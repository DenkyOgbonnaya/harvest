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
import { AuthModule } from './auth/auth.module';
import { ProduceModule } from './produce/produce.module';
import { BuyerModule } from './buyer/buyer.module';
import { BatchModule } from './batch/batch.module';
import { InvoiceModule } from './invoice/invoice.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    PrismaModule,
    NombaModule,
    SmsModule,
    AuthModule,
    CooperativeModule,
    ProduceModule,
    BuyerModule,
    BatchModule,
    InvoiceModule,
    SettlementModule,
    WebhookModule,
    DevModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
