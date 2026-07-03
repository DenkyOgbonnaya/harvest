import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CooperativeService } from './cooperative.service';
import {
  CreateContributionDto,
  CreateCooperativeDto,
  CreateFarmerDto,
  CreateHarvestDto,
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
  create(@Body() dto: CreateCooperativeDto) {
    return this.svc.createCooperative(dto);
  }

  @Get('cooperatives')
  list() {
    return this.svc.listCooperatives();
  }

  @Get('cooperatives/:id')
  get(@Param('id') id: string) {
    return this.svc.getCooperative(id);
  }

  @Post('cooperatives/:id/farmers')
  addFarmer(@Param('id') id: string, @Body() dto: CreateFarmerDto) {
    return this.svc.createFarmer(id, dto);
  }

  @Post('cooperatives/:id/harvests')
  addHarvest(@Param('id') id: string, @Body() dto: CreateHarvestDto) {
    return this.svc.createHarvest(id, dto);
  }

  @Get('harvests/:id')
  getHarvest(@Param('id') id: string) {
    return this.svc.getHarvest(id);
  }

  @Post('harvests/:id/contributions')
  addContribution(
    @Param('id') id: string,
    @Body() dto: CreateContributionDto,
  ) {
    return this.svc.addContribution(id, dto);
  }
}
