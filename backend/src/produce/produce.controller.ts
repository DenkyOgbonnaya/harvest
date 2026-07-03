import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ProduceService } from './produce.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import {
  CreateProduceDto,
  ListProduceQuery,
  UpdateProduceDto,
  UpsertMarketPriceDto,
} from './dto';

@Controller()
export class ProduceController {
  constructor(private readonly svc: ProduceService) {}

  @Post('cooperatives/:id/produce')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateProduceDto,
  ) {
    return this.svc.create(user.id, id, dto);
  }

  @Get('cooperatives/:id/produce')
  list(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query() query: ListProduceQuery,
  ) {
    return this.svc.list(user.id, id, query);
  }

  @Patch('produce/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateProduceDto,
  ) {
    return this.svc.update(user.id, id, dto);
  }

  @Delete('produce/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.remove(user.id, id);
  }

  @Get('cooperatives/:id/market-prices')
  listMarketPrices(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.listMarketPrices(user.id, id);
  }

  @Put('cooperatives/:id/market-prices')
  upsertMarketPrice(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpsertMarketPriceDto,
  ) {
    return this.svc.upsertMarketPrice(user.id, id, dto);
  }
}
