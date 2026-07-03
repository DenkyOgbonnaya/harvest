import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { SettlementService } from './settlement.service';
import { PayoutService } from './payout.service';
import { SettlementController } from './settlement.controller';
import {
  PayoutProcessor,
  SettlementProcessor,
  SmsProcessor,
} from './settlement.processors';

@Module({
  imports: [QueueModule],
  controllers: [SettlementController],
  providers: [
    SettlementService,
    PayoutService,
    SettlementProcessor,
    PayoutProcessor,
    SmsProcessor,
  ],
  exports: [SettlementService, PayoutService],
})
export class SettlementModule {}
