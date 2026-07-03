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
import {
  computeSignature,
  NombaWebhookPayload,
} from '../webhooks/nomba-signature';
import { NombaConfig } from '../config/configuration';
import { Public } from '../auth/public.decorator';

class SimulateWebhookDto {
  // Pay a cooperative's pool account (harvest settlement path)...
  @IsOptional()
  @IsString()
  cooperativeId?: string;

  // ...or pay a specific invoice's virtual account (batch settlement path).
  @IsOptional()
  @IsString()
  invoiceId?: string;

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
@Public()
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
    if (!dto.cooperativeId && !dto.invoiceId) {
      throw new BadRequestException('Provide cooperativeId or invoiceId');
    }

    // Resolve the target account identifiers (invoice VA or cooperative pool).
    let walletId: string | null | undefined;
    let accountNumber: string | null | undefined;
    let accountRef: string;
    if (dto.invoiceId) {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
      });
      if (!invoice) throw new BadRequestException('Invoice not found');
      walletId = invoice.vaWalletId ?? 'invoice-wallet';
      accountNumber = invoice.vaAccountNumber;
      accountRef = invoice.vaAccountRef;
    } else {
      const coop = await this.prisma.cooperative.findUnique({
        where: { id: dto.cooperativeId },
      });
      if (!coop) throw new BadRequestException('Cooperative not found');
      walletId = coop.poolWalletId ?? 'pool-wallet';
      accountNumber = coop.poolVirtualAccountNumber;
      accountRef = coop.poolAccountRef;
    }

    const requestId = dto.requestId ?? randomUUID();
    const timestamp = String(Math.floor(Date.now() / 1000));

    const payload: NombaWebhookPayload = {
      event_type: 'payment_success',
      requestId,
      data: {
        merchant: {
          userId: 'bulk-buyer',
          walletId: walletId ?? 'wallet',
        },
        transaction: {
          transactionId: randomUUID(),
          type: 'vact_transfer',
          time: new Date().toISOString(),
          responseCode: '00',
          transactionAmount: dto.amountNaira,
          aliasAccountNumber: accountNumber,
        } as Record<string, unknown>,
        order: { amount: dto.amountNaira },
        pool: {
          accountRef,
          accountNumber,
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
