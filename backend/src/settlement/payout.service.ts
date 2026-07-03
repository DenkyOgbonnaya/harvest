import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NombaService } from '../nomba/nomba.service';
import { SmsService } from '../sms/sms.service';
import { NombaConfig } from '../config/configuration';
import {
  PAYOUT_QUEUE,
  PayoutJob,
  SMS_QUEUE,
  SmsJob,
} from '../queue/queue.constants';
import { formatNaira, koboToNaira } from '../common/money';

type FinalStatus = 'SUCCESS' | 'FAILED' | 'REFUND';

// Requery cadence for payouts that return PENDING_BILLING (no transfer webhook).
const MAX_REQUERY_ATTEMPTS = 10;
const REQUERY_DELAY_MS = 3000;

@Injectable()
export class PayoutService {
  private readonly logger = new Logger(PayoutService.name);
  private readonly nombaCfg: NombaConfig;

  constructor(
    private readonly prisma: PrismaService,
    private readonly nomba: NombaService,
    private readonly sms: SmsService,
    config: ConfigService,
    @InjectQueue(SMS_QUEUE) private readonly smsQueue: Queue<SmsJob>,
    @InjectQueue(PAYOUT_QUEUE) private readonly payoutQueue: Queue<PayoutJob>,
  ) {
    this.nombaCfg = config.get<NombaConfig>('nomba')!;
  }

  /**
   * Disburse one farmer's share via the Nomba transfers API.
   * Safe to retry: merchantTxRef is the idempotency key, so Nomba will not
   * create a second transfer even if this runs more than once.
   */
  async requestPayout(payoutId: string): Promise<void> {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: { farmer: { include: { cooperative: true } } },
    });
    if (!payout) {
      this.logger.warn(`Payout ${payoutId} not found`);
      return;
    }
    if (payout.status !== 'PENDING') {
      this.logger.log(
        `Payout ${payoutId} status=${payout.status}, skipping request (idempotent)`,
      );
      return;
    }

    const bankCode =
      payout.farmer.payoutBankCode ?? this.nombaCfg.nombankMfbBankCode;
    const accountNumber = payout.farmer.payoutAccountNumber;
    if (!accountNumber || !bankCode) {
      await this.prisma.payout.update({
        where: { id: payoutId },
        data: {
          status: 'FAILED',
          failureReason: 'Missing payout account number or bank code',
        },
      });
      this.logger.error(`Payout ${payoutId} missing destination account`);
      return;
    }

    await this.prisma.payout.update({
      where: { id: payoutId },
      data: { status: 'REQUESTED', failureReason: null },
    });

    try {
      const res = await this.nomba.transfer({
        amount: koboToNaira(payout.amountKobo),
        accountNumber,
        accountName: payout.farmer.payoutAccountName ?? payout.farmer.name,
        bankCode,
        merchantTxRef: payout.merchantTxRef,
        senderName: payout.farmer.cooperative.name,
        narration: `Harvest payout - ${payout.farmer.cooperative.name}`,
      });

      const status = String(res.status).toUpperCase();
      if (status === 'SUCCESS') {
        await this.finalizePayout(payoutId, 'SUCCESS', res.id);
      } else if (status === 'PENDING_BILLING' || status === 'PENDING') {
        await this.prisma.payout.update({
          where: { id: payoutId },
          data: { nombaTransferId: res.id },
        });
        this.logger.log(
          `Payout ${payoutId} pending at Nomba (id=${res.id}); scheduling requery`,
        );
        await this.scheduleRequery(payoutId, 1);
      } else if (status === 'REFUND' || status === 'FAILED') {
        await this.finalizePayout(payoutId, status, res.id);
      } else {
        this.logger.warn(
          `Payout ${payoutId} returned unexpected status ${status}; leaving REQUESTED`,
        );
      }
    } catch (err) {
      // Revert to PENDING so BullMQ retries; merchantTxRef keeps the retry safe.
      await this.prisma.payout.update({
        where: { id: payoutId },
        data: { status: 'PENDING', failureReason: String(err) },
      });
      throw err;
    }
  }

  /**
   * Apply the terminal status of a transfer (from the API response or the
   * transfer-result webhook). Idempotent: only acts on a non-terminal payout.
   */
  async finalizePayout(
    payoutId: string,
    finalStatus: FinalStatus,
    transferId?: string,
  ): Promise<void> {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
    });
    if (!payout) return;
    if (['SUCCESS', 'FAILED', 'REFUND'].includes(payout.status)) {
      return; // already terminal
    }

    if (finalStatus === 'SUCCESS') {
      await this.prisma.$transaction(async (tx) => {
        const agg = await tx.ledgerEntry.aggregate({
          where: { settlementId: payout.settlementId, type: 'PAYOUT' },
          _sum: { amountKobo: true },
        });
        const settlement = await tx.settlement.findUniqueOrThrow({
          where: { id: payout.settlementId },
        });
        const paidSoFar = agg._sum.amountKobo ?? 0n; // negative or 0
        const balanceAfter =
          settlement.grossKobo + paidSoFar - payout.amountKobo;

        await tx.payout.update({
          where: { id: payoutId },
          data: {
            status: 'SUCCESS',
            nombaTransferId: transferId ?? payout.nombaTransferId,
          },
        });
        await tx.ledgerEntry.create({
          data: {
            settlementId: payout.settlementId,
            type: 'PAYOUT',
            farmerId: payout.farmerId,
            amountKobo: -payout.amountKobo,
            balanceAfterKobo: balanceAfter,
            ref: payout.merchantTxRef,
          },
        });
      });
      await this.smsQueue.add(
        'sms',
        { payoutId },
        { jobId: `sms-${payoutId}` },
      );
    } else {
      await this.prisma.payout.update({
        where: { id: payoutId },
        data: {
          status: finalStatus,
          nombaTransferId: transferId ?? payout.nombaTransferId,
        },
      });
    }

    await this.maybeCompleteSettlement(payout.settlementId);
  }

  private async scheduleRequery(payoutId: string, attempt: number) {
    await this.payoutQueue.add(
      'requery',
      { payoutId, mode: 'requery', attempt },
      { delay: REQUERY_DELAY_MS, jobId: `requery-${payoutId}-${attempt}` },
    );
  }

  /**
   * Poll a pending payout's final status via requery, finalizing it once
   * terminal. Re-schedules itself (bounded) while still PENDING_BILLING — this
   * is how payouts complete when the transfer-result webhook is not wired.
   */
  async pollPayoutStatus(payoutId: string, attempt: number): Promise<void> {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
    });
    if (!payout) return;
    if (['SUCCESS', 'FAILED', 'REFUND'].includes(payout.status)) return;

    const outcome = await this.nomba.getTransferStatus(payout.merchantTxRef);
    if (outcome === 'PENDING') {
      if (attempt >= MAX_REQUERY_ATTEMPTS) {
        this.logger.warn(
          `Payout ${payoutId} still pending after ${attempt} requeries; leaving REQUESTED`,
        );
        return;
      }
      await this.scheduleRequery(payoutId, attempt + 1);
      return;
    }
    this.logger.log(`Payout ${payoutId} requery -> ${outcome}`);
    await this.finalizePayout(
      payoutId,
      outcome,
      payout.nombaTransferId ?? undefined,
    );
  }

  /** Look up a payout by its Nomba idempotency ref (used by transfer webhooks). */
  async finalizeByMerchantTxRef(
    merchantTxRef: string,
    finalStatus: FinalStatus,
    transferId?: string,
  ): Promise<void> {
    const payout = await this.prisma.payout.findUnique({
      where: { merchantTxRef },
    });
    if (!payout) {
      this.logger.warn(`No payout for merchantTxRef=${merchantTxRef}`);
      return;
    }
    await this.finalizePayout(payout.id, finalStatus, transferId);
  }

  private async maybeCompleteSettlement(settlementId: string): Promise<void> {
    const pending = await this.prisma.payout.count({
      where: { settlementId, status: { in: ['PENDING', 'REQUESTED'] } },
    });
    if (pending > 0) return;
    const failed = await this.prisma.payout.count({
      where: { settlementId, status: { in: ['FAILED', 'REFUND'] } },
    });
    const settlement = await this.prisma.settlement.update({
      where: { id: settlementId },
      data: { status: failed > 0 ? 'FAILED' : 'COMPLETED' },
    });

    // Batch-invoice settlements: advance the batch to COMPLETED once fully paid.
    if (failed === 0 && settlement.batchId) {
      await this.prisma.batch.update({
        where: { id: settlement.batchId },
        data: { status: 'COMPLETED' },
      });
      await this.prisma.batchActivity.create({
        data: {
          batchId: settlement.batchId,
          message: 'All farmer payouts completed — batch closed',
        },
      });
    }
  }

  /** Send the farmer's plain-text SMS receipt. Idempotent on smsStatus. */
  async sendReceipt(payoutId: string): Promise<void> {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: { farmer: { include: { cooperative: true } } },
    });
    if (!payout) return;
    if (payout.smsStatus === 'SENT') return;

    const message =
      `Harvest: You received ${formatNaira(payout.amountKobo)} ` +
      `for your produce via ${payout.farmer.cooperative.name}. ` +
      `Ref ${payout.merchantTxRef}. Cash out at any POS agent.`;

    const res = await this.sms.send(payout.farmer.phoneE164, message);
    await this.prisma.payout.update({
      where: { id: payoutId },
      data: { smsStatus: res.ok ? 'SENT' : 'FAILED' },
    });
    if (!res.ok) throw new Error(`SMS failed: ${res.error}`);
  }
}
