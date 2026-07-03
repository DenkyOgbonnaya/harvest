import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { WebhookService } from './webhook.service';
import type { NombaWebhookPayload } from './nomba-signature';
import { Public } from '../auth/public.decorator';

@Controller('webhooks')
@Public()
export class WebhookController {
  constructor(private readonly webhooks: WebhookService) {}

  /**
   * Nomba webhook sink. Always returns 2XX once the event is durably recorded,
   * so Nomba does not retry for application-level reasons; only unexpected
   * errors (which throw) yield a non-2XX and a Nomba retry.
   */
  @Post('nomba')
  @HttpCode(200)
  async nomba(
    @Body() payload: NombaWebhookPayload,
    @Headers('nomba-timestamp') timestamp: string,
    @Headers('nomba-signature') signature: string,
  ) {
    return this.webhooks.handleNomba(payload, timestamp, signature);
  }
}
