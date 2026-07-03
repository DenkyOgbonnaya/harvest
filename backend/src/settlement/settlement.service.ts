import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { PAYOUT_QUEUE, PayoutJob } from '../queue/queue.constants';
import { NombaWebhookPayload } from '../webhooks/nomba-signature';
import {
  collectIdentifiers,
  extractAmountKobo,
} from '../webhooks/payload.helpers';
import { splitProportionally, SplitInput } from './split';
import { genMerchantTxRef } from './merchant-ref';
import { formatNaira } from '../common/money';

@Injectable()
export class SettlementService {
  private readonly logger = new Logger(SettlementService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(PAYOUT_QUEUE) private readonly payoutQueue: Queue<PayoutJob>,
  ) {}

  /**
   * Turn a verified `payment_success` webhook into a proportional fan-out.
   * Idempotent: a duplicate event (same requestId) can never create a second
   * settlement, because Settlement.webhookRequestId is UNIQUE.
   */
  async processSettlement(webhookRequestId: string): Promise<void> {
    const event = await this.prisma.webhookEvent.findUnique({
      where: { requestId: webhookRequestId },
    });
    if (!event) {
      this.logger.warn(`No webhook event for requestId=${webhookRequestId}`);
      return;
    }

    const existing = await this.prisma.settlement.findUnique({
      where: { webhookRequestId },
    });
    if (existing) {
      this.logger.log(
        `Settlement already exists for ${webhookRequestId} (idempotent no-op)`,
      );
      await this.enqueuePayouts(existing.id);
      return;
    }

    const payload = event.rawPayload as unknown as NombaWebhookPayload;
    const ids = collectIdentifiers(payload);

    // Batch/invoice payment? A dedicated invoice virtual account was paid.
    const invoice = await this.matchInvoice(ids);
    if (invoice) {
      await this.settleBatch(
        invoice,
        extractAmountKobo(payload),
        webhookRequestId,
      );
      return;
    }

    const coops = await this.prisma.cooperative.findMany();
    const coop = coops.find(
      (c) =>
        (c.poolVirtualAccountNumber && ids.has(c.poolVirtualAccountNumber)) ||
        ids.has(c.poolAccountRef) ||
        (c.poolWalletId && ids.has(c.poolWalletId)),
    );
    if (!coop) {
      this.logger.warn(
        `No cooperative matched credit webhook ${webhookRequestId}; ignoring`,
      );
      await this.markEvent(webhookRequestId, 'IGNORED');
      return;
    }

    const harvest = await this.prisma.harvest.findFirst({
      where: { cooperativeId: coop.id, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      include: { contributions: true },
    });
    if (!harvest || harvest.contributions.length === 0) {
      this.logger.warn(
        `Cooperative ${coop.id} has no open harvest with contributions; ignoring ${webhookRequestId}`,
      );
      await this.markEvent(webhookRequestId, 'IGNORED');
      return;
    }

    // Aggregate produce weight per farmer for this harvest batch.
    const weightByFarmer = new Map<string, number>();
    for (const c of harvest.contributions) {
      weightByFarmer.set(
        c.farmerId,
        (weightByFarmer.get(c.farmerId) ?? 0) + c.weightUnits,
      );
    }
    const participants: SplitInput[] = [...weightByFarmer.entries()].map(
      ([id, weight]) => ({ id, weight }),
    );

    const grossKobo = extractAmountKobo(payload);
    if (grossKobo <= 0n) {
      this.logger.warn(
        `Credit webhook ${webhookRequestId} has no amount; ignoring`,
      );
      await this.markEvent(webhookRequestId, 'IGNORED');
      return;
    }

    const shares = splitProportionally(grossKobo, participants);

    const settlementId = await this.prisma.$transaction(async (tx) => {
      const settlement = await tx.settlement.create({
        data: {
          cooperativeId: coop.id,
          harvestId: harvest.id,
          webhookRequestId,
          grossKobo,
          status: 'DISBURSING',
        },
      });

      await tx.ledgerEntry.create({
        data: {
          settlementId: settlement.id,
          type: 'INFLOW',
          amountKobo: grossKobo,
          balanceAfterKobo: grossKobo,
          ref: event.requestId,
        },
      });

      for (const share of shares) {
        await tx.payout.create({
          data: {
            settlementId: settlement.id,
            farmerId: share.id,
            amountKobo: share.amountKobo,
            merchantTxRef: genMerchantTxRef(webhookRequestId, share.id),
            status: 'PENDING',
          },
        });
      }

      await tx.harvest.update({
        where: { id: harvest.id },
        data: { status: 'SETTLED' },
      });
      await tx.webhookEvent.update({
        where: { requestId: webhookRequestId },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });

      return settlement.id;
    });

    this.logger.log(
      `Settlement ${settlementId}: split ${grossKobo} kobo across ${shares.length} farmers`,
    );
    await this.enqueuePayouts(settlementId);
  }

  /** Find an unpaid invoice whose dedicated VA matches the credited account. */
  private async matchInvoice(ids: Set<string>) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        status: { in: ['SENT', 'OVERDUE'] },
        vaAccountNumber: { not: null },
      },
      include: {
        batch: { include: { produceRecords: true } },
      },
    });
    return (
      invoices.find(
        (inv) =>
          (inv.vaAccountNumber && ids.has(inv.vaAccountNumber)) ||
          (inv.vaWalletId && ids.has(inv.vaWalletId)) ||
          ids.has(inv.vaAccountRef),
      ) ?? null
    );
  }

  /**
   * Settle a paid batch invoice: fan the produce proceeds out to the batch's
   * farmers, proportional to each farmer's produce value. Logistics charges
   * (transport + other) are retained by the cooperative and excluded from the
   * distributable pool, so payouts reconcile exactly to the settlement gross.
   */
  private async settleBatch(
    invoice: Awaited<ReturnType<SettlementService['matchInvoice']>> & object,
    receivedKobo: bigint,
    webhookRequestId: string,
  ): Promise<void> {
    const records = invoice.batch.produceRecords;
    const weightByFarmer = new Map<string, bigint>();
    for (const r of records) {
      weightByFarmer.set(
        r.farmerId,
        (weightByFarmer.get(r.farmerId) ?? 0n) + r.estimatedValueKobo,
      );
    }
    const participants: SplitInput[] = [...weightByFarmer.entries()].map(
      ([id, weight]) => ({ id, weight: Number(weight) }),
    );

    const distributableKobo =
      receivedKobo - invoice.transportKobo - invoice.otherChargesKobo;
    const totalWeight = [...weightByFarmer.values()].reduce(
      (a, b) => a + b,
      0n,
    );
    if (distributableKobo <= 0n || totalWeight === 0n) {
      this.logger.warn(
        `Invoice ${invoice.invoiceNumber}: nothing distributable (received=${receivedKobo}); ignoring ${webhookRequestId}`,
      );
      await this.markEvent(webhookRequestId, 'IGNORED');
      return;
    }

    const shares = splitProportionally(distributableKobo, participants);

    const settlementId = await this.prisma.$transaction(async (tx) => {
      const settlement = await tx.settlement.create({
        data: {
          cooperativeId: invoice.cooperativeId,
          batchId: invoice.batchId,
          invoiceId: invoice.id,
          webhookRequestId,
          grossKobo: distributableKobo,
          status: 'DISBURSING',
        },
      });
      await tx.ledgerEntry.create({
        data: {
          settlementId: settlement.id,
          type: 'INFLOW',
          amountKobo: distributableKobo,
          balanceAfterKobo: distributableKobo,
          ref: webhookRequestId,
        },
      });
      for (const share of shares) {
        await tx.payout.create({
          data: {
            settlementId: settlement.id,
            farmerId: share.id,
            amountKobo: share.amountKobo,
            merchantTxRef: genMerchantTxRef(webhookRequestId, share.id),
            status: 'PENDING',
          },
        });
      }
      await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: 'PAID' },
      });
      await tx.batch.update({
        where: { id: invoice.batchId },
        data: { status: 'SETTLED' },
      });
      await tx.produceRecord.updateMany({
        where: { batchId: invoice.batchId },
        data: { status: 'SOLD' },
      });
      await tx.batchActivity.create({
        data: {
          batchId: invoice.batchId,
          message: `Payment received — settling ${formatNaira(distributableKobo)} to ${shares.length} farmer(s)`,
        },
      });
      await tx.webhookEvent.update({
        where: { requestId: webhookRequestId },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });
      return settlement.id;
    });

    this.logger.log(
      `Batch settlement ${settlementId}: split ${distributableKobo} kobo across ${shares.length} farmers`,
    );
    await this.enqueuePayouts(settlementId);
  }

  private async enqueuePayouts(settlementId: string): Promise<void> {
    const payouts = await this.prisma.payout.findMany({
      where: { settlementId, status: 'PENDING' },
    });
    for (const p of payouts) {
      // jobId = payout id -> enqueuing the same payout twice is a no-op
      await this.payoutQueue.add('payout', { payoutId: p.id }, { jobId: p.id });
    }
  }

  private async markEvent(
    requestId: string,
    status: 'PROCESSED' | 'IGNORED',
  ): Promise<void> {
    await this.prisma.webhookEvent.update({
      where: { requestId },
      data: { status, processedAt: new Date() },
    });
  }

  async getSettlement(userId: string, id: string) {
    const settlement = await this.prisma.settlement.findUnique({
      where: { id },
      include: {
        cooperative: true,
        harvest: true,
        payouts: { include: { farmer: true }, orderBy: { createdAt: 'asc' } },
        ledgerEntries: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!settlement) throw new NotFoundException('Settlement not found');
    if (settlement.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your settlement');
    }
    return settlement;
  }

  async listByCooperative(userId: string, cooperativeId: string) {
    return this.prisma.settlement.findMany({
      where: { cooperativeId, cooperative: { ownerId: userId } },
      orderBy: { createdAt: 'desc' },
      include: {
        payouts: true,
        _count: { select: { payouts: true } },
      },
    });
  }
}
