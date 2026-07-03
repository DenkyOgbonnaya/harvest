import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../webhooks/webhook.service';
import { computeSignature, NombaWebhookPayload } from '../webhooks/nomba-signature';
import { NombaConfig } from '../config/configuration';

class SimulateWebhookDto {
  @IsString()
  cooperativeId!: string;

  @IsNumber()
  @Min(1)
  amountNaira!: number;

  // Optional: reuse a requestId to simulate a duplicate/retried webhook.
  @IsOptional()
  @IsString()
  requestId?: string;
}

/**
 * Dev-only endpoint that builds a correctly-signed Nomba `payment_success`
 * webhook for a cooperative's pool account and feeds it through the real
 * verification + idempotency + settlement pipeline. Guarded by ENABLE_DEV_ROUTES.
 */
@Controller('dev')
export class DevController {
  private readonly nombaCfg: NombaConfig;
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: WebhookService,
    config: ConfigService,
  ) {
    this.nombaCfg = config.get<NombaConfig>('nomba')!;
    this.enabled = config.get<boolean>('enableDevRoutes') ?? false;
  }

  @Post('simulate-webhook')
  async simulate(@Body() dto: SimulateWebhookDto) {
    if (!this.enabled) {
      throw new ForbiddenException('Dev routes are disabled');
    }
    const coop = await this.prisma.cooperative.findUnique({
      where: { id: dto.cooperativeId },
    });
    if (!coop) throw new BadRequestException('Cooperative not found');

    const requestId = dto.requestId ?? randomUUID();
    const timestamp = String(Math.floor(Date.now() / 1000));

    const payload: NombaWebhookPayload = {
      event_type: 'payment_success',
      requestId,
      data: {
        merchant: {
          userId: 'bulk-buyer',
          walletId: coop.poolWalletId ?? 'pool-wallet',
        },
        transaction: {
          transactionId: randomUUID(),
          type: 'vact_transfer',
          time: new Date().toISOString(),
          responseCode: '00',
          transactionAmount: dto.amountNaira,
          aliasAccountNumber: coop.poolVirtualAccountNumber,
        } as Record<string, unknown>,
        order: { amount: dto.amountNaira },
        pool: {
          accountRef: coop.poolAccountRef,
          accountNumber: coop.poolVirtualAccountNumber,
        },
      },
    };

    const signature = computeSignature(
      payload,
      timestamp,
      this.nombaCfg.signatureKey,
    );

    const result = await this.webhooks.handleNomba(
      payload,
      timestamp,
      signature,
    );

    return { requestId, timestamp, signature, result };
  }
}
