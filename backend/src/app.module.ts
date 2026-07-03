import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { NombaModule } from './nomba/nomba.module';
import { SmsModule } from './sms/sms.module';
import { CooperativeModule } from './cooperative/cooperative.module';
import { SettlementModule } from './settlement/settlement.module';
import { WebhookModule } from './webhooks/webhook.module';
import { DevModule } from './dev/dev.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    PrismaModule,
    NombaModule,
    SmsModule,
    CooperativeModule,
    SettlementModule,
    WebhookModule,
    DevModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
