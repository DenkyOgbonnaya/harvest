import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { SettlementModule } from '../settlement/settlement.module';
import { WebhookController } from './webhook.controller';
import { WebhookService } from './webhook.service';

@Module({
  imports: [QueueModule, SettlementModule],
  controllers: [WebhookController],
  providers: [WebhookService],
  exports: [WebhookService],
})
export class WebhookModule {}
