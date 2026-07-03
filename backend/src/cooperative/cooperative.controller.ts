import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CooperativeService } from './cooperative.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import {
  CreateContributionDto,
  CreateCooperativeDto,
  CreateFarmerDto,
  CreateHarvestDto,
  ImportFarmersDto,
  LookupAccountDto,
} from './dto';

@Controller()
export class CooperativeController {
  constructor(private readonly svc: CooperativeService) {}

  @Get('banks')
  banks() {
    return this.svc.listBanks();
  }

  @Post('banks/lookup')
  lookup(@Body() dto: LookupAccountDto) {
    return this.svc.lookupAccount(dto.accountNumber, dto.bankCode);
  }

  @Post('cooperatives')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCooperativeDto) {
    return this.svc.createCooperative(user.id, dto);
  }

  @Get('cooperatives')
  list(@CurrentUser() user: AuthUser) {
    return this.svc.listCooperatives(user.id);
  }

  @Get('cooperatives/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.getCooperative(user.id, id);
  }

  @Post('cooperatives/:id/farmers')
  addFarmer(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateFarmerDto,
  ) {
    return this.svc.createFarmer(user.id, id, dto);
  }

  @Post('cooperatives/:id/farmers/import')
  importFarmers(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ImportFarmersDto,
  ) {
    return this.svc.importFarmers(user.id, id, dto.farmers);
  }

  @Post('cooperatives/:id/harvests')
  addHarvest(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateHarvestDto,
  ) {
    return this.svc.createHarvest(user.id, id, dto);
  }

  @Get('harvests/:id')
  getHarvest(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.getHarvest(user.id, id);
  }

  @Post('harvests/:id/contributions')
  addContribution(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateContributionDto,
  ) {
    return this.svc.addContribution(user.id, id, dto);
  }
}
