import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PayoutService } from '../settlement/payout.service';
import { NombaConfig } from '../config/configuration';
import { SETTLEMENT_QUEUE, SettlementJob } from '../queue/queue.constants';
import { NombaWebhookPayload, verifyNombaSignature } from './nomba-signature';
import { collectIdentifiers } from './payload.helpers';

type FinalStatus = 'SUCCESS' | 'FAILED' | 'REFUND';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private readonly signatureKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payouts: PayoutService,
    config: ConfigService,
    @InjectQueue(SETTLEMENT_QUEUE)
    private readonly settlementQueue: Queue<SettlementJob>,
  ) {
    this.signatureKey = config.get<NombaConfig>('nomba')!.signatureKey;
  }

  async handleNomba(
    payload: NombaWebhookPayload,
    timestamp: string,
    signature: string | undefined,
  ): Promise<{ received: true; status: string }> {
    const requestId = payload?.requestId;
    if (!requestId) {
      this.logger.warn('Webhook missing requestId; acking without processing');
      return { received: true, status: 'no_request_id' };
    }

    const signatureValid = verifyNombaSignature(
      payload,
      timestamp,
      signature,
      this.signatureKey,
    );

    // Idempotency gate: requestId is UNIQUE. A duplicate delivery is a no-op.
    try {
      await this.prisma.webhookEvent.create({
        data: {
          requestId,
          eventType: payload.event_type ?? 'unknown',
          signatureValid,
          status: signatureValid ? 'RECEIVED' : 'IGNORED',
          rawPayload: payload as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        this.logger.log(
          `Duplicate webhook ${requestId}; ignoring (idempotent)`,
        );
        return { received: true, status: 'duplicate' };
      }
      throw err;
    }

    if (!signatureValid) {
      this.logger.warn(`Invalid signature for webhook ${requestId}; ignoring`);
      return { received: true, status: 'invalid_signature' };
    }

    return this.route(payload, requestId);
  }

  private async route(
    payload: NombaWebhookPayload,
    requestId: string,
  ): Promise<{ received: true; status: string }> {
    const ids = collectIdentifiers(payload);
    const txRef = [...ids].find((s) => s.startsWith('hv_'));

    if (txRef) {
      // Transfer-result event for one of our payouts.
      const finalStatus = this.deriveTransferStatus(payload);
      const transferId = payload.data?.transaction?.transactionId;
      await this.payouts.finalizeByMerchantTxRef(
        txRef,
        finalStatus,
        transferId,
      );
      this.logger.log(
        `Transfer result ${requestId}: ${txRef} -> ${finalStatus}`,
      );
      return {
        received: true,
        status: `transfer_${finalStatus.toLowerCase()}`,
      };
    }

    if (payload.event_type === 'payment_success') {
      // Inbound buyer credit -> fan out. Heavy work happens off the request.
      await this.settlementQueue.add(
        'settlement',
        { webhookRequestId: requestId },
        { jobId: requestId },
      );
      return { received: true, status: 'settlement_enqueued' };
    }

    this.logger.log(
      `Unhandled event_type=${payload.event_type} (${requestId}); acking`,
    );
    return { received: true, status: 'unhandled' };
  }

  private deriveTransferStatus(payload: NombaWebhookPayload): FinalStatus {
    const et = (payload.event_type ?? '').toLowerCase();
    const rc = payload.data?.transaction?.responseCode;
    if (et.includes('refund') || et.includes('reversal')) return 'REFUND';
    if (et.includes('fail') || (rc != null && rc !== '00' && rc !== '0')) {
      return 'FAILED';
    }
    return 'SUCCESS';
  }
}
