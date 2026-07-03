import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmsConfig } from '../config/configuration';

export interface SmsResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

/**
 * SMS receipts via Africa's Talking, behind a provider interface.
 *
 * When SMS_MOCK is set (default in dev), no real SMS is sent — the receipt is
 * logged instead, so the end-to-end flow is fully demoable without live credits.
 * Phone numbers must be E.164 (e.g. +2348012345678).
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly cfg: SmsConfig;
  private client: { send: (opts: Record<string, unknown>) => Promise<unknown> } | null =
    null;

  constructor(config: ConfigService) {
    this.cfg = config.get<SmsConfig>('sms')!;
    if (!this.cfg.mock && this.cfg.apiKey) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const AfricasTalking = require('africastalking');
        const at = AfricasTalking({
          apiKey: this.cfg.apiKey,
          username: this.cfg.username,
        });
        this.client = at.SMS;
        this.logger.log(
          `Africa's Talking SMS enabled (username=${this.cfg.username})`,
        );
      } catch (err) {
        this.logger.error(
          `Failed to init Africa's Talking, falling back to mock: ${String(err)}`,
        );
      }
    } else {
      this.logger.log('SMS running in MOCK mode (receipts will be logged)');
    }
  }

  async send(to: string, message: string): Promise<SmsResult> {
    if (!this.client) {
      this.logger.log(`[SMS MOCK] -> ${to}: ${message}`);
      return { ok: true, providerId: 'mock' };
    }
    try {
      const opts: Record<string, unknown> = { to: [to], message };
      if (this.cfg.senderId) opts.from = this.cfg.senderId;
      const res = (await this.client.send(opts)) as {
        SMSMessageData?: { Recipients?: Array<{ messageId?: string }> };
      };
      const providerId =
        res?.SMSMessageData?.Recipients?.[0]?.messageId ?? 'sent';
      this.logger.log(`SMS sent to ${to} (id=${providerId})`);
      return { ok: true, providerId };
    } catch (err) {
      this.logger.error(`SMS to ${to} failed: ${String(err)}`);
      return { ok: false, error: String(err) };
    }
  }
}
