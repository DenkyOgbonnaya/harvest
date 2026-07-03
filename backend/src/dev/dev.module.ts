import { Module } from '@nestjs/common';
import { WebhookModule } from '../webhooks/webhook.module';
import { DevController } from './dev.controller';

@Module({
  imports: [WebhookModule],
  controllers: [DevController],
})
export class DevModule {}
