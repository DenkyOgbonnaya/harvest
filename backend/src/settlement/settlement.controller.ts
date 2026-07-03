import { Controller, Get, Param } from '@nestjs/common';
import { SettlementService } from './settlement.service';

@Controller()
export class SettlementController {
  constructor(private readonly settlement: SettlementService) {}

  @Get('settlements/:id')
  getSettlement(@Param('id') id: string) {
    return this.settlement.getSettlement(id);
  }

  @Get('cooperatives/:id/settlements')
  listForCooperative(@Param('id') cooperativeId: string) {
    return this.settlement.listByCooperative(cooperativeId);
  }
}
