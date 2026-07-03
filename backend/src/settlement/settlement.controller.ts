import { Controller, Get, Param } from '@nestjs/common';
import { SettlementService } from './settlement.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@Controller()
export class SettlementController {
  constructor(private readonly settlement: SettlementService) {}

  @Get('settlements/:id')
  getSettlement(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.settlement.getSettlement(user.id, id);
  }

  @Get('cooperatives/:id/settlements')
  listForCooperative(
    @CurrentUser() user: AuthUser,
    @Param('id') cooperativeId: string,
  ) {
    return this.settlement.listByCooperative(user.id, cooperativeId);
  }
}
