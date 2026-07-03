import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  PAYOUT_QUEUE,
  PayoutJob,
  SETTLEMENT_QUEUE,
  SettlementJob,
  SMS_QUEUE,
  SmsJob,
} from '../queue/queue.constants';
import { SettlementService } from './settlement.service';
import { PayoutService } from './payout.service';

@Processor(SETTLEMENT_QUEUE)
export class SettlementProcessor extends WorkerHost {
  private readonly logger = new Logger(SettlementProcessor.name);
  constructor(private readonly settlement: SettlementService) {
    super();
  }
  async process(job: Job<SettlementJob>): Promise<void> {
    this.logger.log(`Processing settlement for ${job.data.webhookRequestId}`);
    await this.settlement.processSettlement(job.data.webhookRequestId);
  }
}

@Processor(PAYOUT_QUEUE, { concurrency: 1 })
export class PayoutProcessor extends WorkerHost {
  private readonly logger = new Logger(PayoutProcessor.name);
  constructor(private readonly payouts: PayoutService) {
    super();
  }
  async process(job: Job<PayoutJob>): Promise<void> {
    if (job.data.mode === 'requery') {
      await this.payouts.pollPayoutStatus(
        job.data.payoutId,
        job.data.attempt ?? 1,
      );
      return;
    }
    this.logger.log(`Processing payout ${job.data.payoutId}`);
    await this.payouts.requestPayout(job.data.payoutId);
  }
}

@Processor(SMS_QUEUE)
export class SmsProcessor extends WorkerHost {
  private readonly logger = new Logger(SmsProcessor.name);
  constructor(private readonly payouts: PayoutService) {
    super();
  }
  async process(job: Job<SmsJob>): Promise<void> {
    this.logger.log(`Sending SMS receipt for payout ${job.data.payoutId}`);
    await this.payouts.sendReceipt(job.data.payoutId);
  }
}
