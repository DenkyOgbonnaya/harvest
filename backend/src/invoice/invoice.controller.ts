import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { InvoiceService } from './invoice.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { GenerateInvoiceDto } from './dto';

@Controller()
export class InvoiceController {
  constructor(private readonly svc: InvoiceService) {}

  @Post('batches/:id/invoice')
  generate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: GenerateInvoiceDto,
  ) {
    return this.svc.generate(user.id, id, dto);
  }

  @Get('cooperatives/:id/invoices')
  list(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.listForCooperative(user.id, id);
  }

  @Get('invoices/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.getDetail(user.id, id);
  }

  @Post('invoices/:id/send')
  send(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.send(user.id, id);
  }

  @Post('invoices/:id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.cancel(user.id, id);
  }

  @Get('invoices/:id/pdf')
  async pdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const buffer = await this.svc.generatePdf(user.id, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="invoice-${id}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
