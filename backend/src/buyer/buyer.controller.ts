import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { BuyerService } from './buyer.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { CreateBuyerDto, UpdateBuyerDto } from './dto';

@Controller()
export class BuyerController {
  constructor(private readonly svc: BuyerService) {}

  @Post('cooperatives/:id/buyers')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateBuyerDto,
  ) {
    return this.svc.create(user.id, id, dto);
  }

  @Get('cooperatives/:id/buyers')
  list(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.list(user.id, id);
  }

  @Patch('buyers/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateBuyerDto,
  ) {
    return this.svc.update(user.id, id, dto);
  }

  @Delete('buyers/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.remove(user.id, id);
  }
}
