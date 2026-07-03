import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { BatchService } from './batch.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { AddRecordsDto, CreateBatchDto } from './dto';

@Controller()
export class BatchController {
  constructor(private readonly svc: BatchService) {}

  @Post('cooperatives/:id/batches')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateBatchDto,
  ) {
    return this.svc.create(user.id, id, dto);
  }

  @Get('cooperatives/:id/batches')
  list(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.list(user.id, id);
  }

  @Get('batches/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.getDetail(user.id, id);
  }

  @Post('batches/:id/records')
  addRecords(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AddRecordsDto,
  ) {
    return this.svc.addRecords(user.id, id, dto);
  }

  @Delete('batches/:id/records/:recordId')
  removeRecord(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('recordId') recordId: string,
  ) {
    return this.svc.removeRecord(user.id, id, recordId);
  }

  @Post('batches/:id/ready')
  markReady(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.svc.markReady(user.id, id);
  }
}
