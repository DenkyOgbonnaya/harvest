import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProduceRecord } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddRecordsDto, CreateBatchDto } from './dto';
import { summarizeBatch } from './batch.aggregate';

@Injectable()
export class BatchService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, cooperativeId: string, dto: CreateBatchDto) {
    await this.ensureCooperative(userId, cooperativeId);

    const records = await this.prisma.produceRecord.findMany({
      where: { id: { in: dto.produceRecordIds } },
    });
    this.assertAssignable(records, dto.produceRecordIds, cooperativeId);
    const { crop } = this.assertUniform(records);

    const batchNumber = await this.nextBatchNumber(cooperativeId);

    const batch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.batch.create({
        data: {
          cooperativeId,
          batchNumber,
          name: dto.name,
          crop,
          createdByUserId: userId,
          status: 'DRAFT',
        },
      });
      await tx.produceRecord.updateMany({
        where: { id: { in: dto.produceRecordIds } },
        data: { batchId: created.id, status: 'ASSIGNED' },
      });
      await tx.batchActivity.create({
        data: {
          batchId: created.id,
          message: `Batch created with ${records.length} produce record(s)`,
        },
      });
      return created;
    });

    return this.getDetail(userId, batch.id);
  }

  async list(userId: string, cooperativeId: string) {
    await this.ensureCooperative(userId, cooperativeId);
    const batches = await this.prisma.batch.findMany({
      where: { cooperativeId },
      orderBy: { createdAt: 'desc' },
      include: {
        buyer: true,
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
        produceRecords: { include: { farmer: true } },
      },
    });
    return batches.map((b) => {
      const { produceRecords, ...rest } = b;
      return { ...rest, summary: summarizeBatch(produceRecords) };
    });
  }

  async getDetail(userId: string, id: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { id },
      include: {
        cooperative: true,
        buyer: true,
        invoice: true,
        settlement: { select: { id: true, status: true } },
        produceRecords: {
          include: { farmer: true },
          orderBy: { createdAt: 'asc' },
        },
        activities: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!batch) throw new NotFoundException('Batch not found');
    if (batch.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your batch');
    }
    return { ...batch, summary: summarizeBatch(batch.produceRecords) };
  }

  async addRecords(userId: string, batchId: string, dto: AddRecordsDto) {
    const batch = await this.getMutableBatch(userId, batchId);

    const records = await this.prisma.produceRecord.findMany({
      where: { id: { in: dto.produceRecordIds } },
    });
    this.assertAssignable(records, dto.produceRecordIds, batch.cooperativeId);
    // New records must match the batch's crop and existing unit.
    const existing = await this.prisma.produceRecord.findFirst({
      where: { batchId },
    });
    const all = existing ? [existing, ...records] : records;
    this.assertUniform(all);
    if (records.some((r) => r.crop !== batch.crop)) {
      throw new BadRequestException(`All records must be crop "${batch.crop}"`);
    }

    await this.prisma.$transaction([
      this.prisma.produceRecord.updateMany({
        where: { id: { in: dto.produceRecordIds } },
        data: { batchId, status: 'ASSIGNED' },
      }),
      this.prisma.batchActivity.create({
        data: {
          batchId,
          message: `Added ${records.length} produce record(s)`,
        },
      }),
    ]);
    return this.getDetail(userId, batchId);
  }

  async removeRecord(userId: string, batchId: string, recordId: string) {
    const batch = await this.getMutableBatch(userId, batchId);
    const record = await this.prisma.produceRecord.findUnique({
      where: { id: recordId },
    });
    if (!record || record.batchId !== batch.id) {
      throw new BadRequestException('Record is not part of this batch');
    }
    await this.prisma.$transaction([
      this.prisma.produceRecord.update({
        where: { id: recordId },
        data: { batchId: null, status: 'AVAILABLE' },
      }),
      this.prisma.batchActivity.create({
        data: { batchId, message: `Removed a produce record` },
      }),
    ]);
    return this.getDetail(userId, batchId);
  }

  async markReady(userId: string, batchId: string) {
    const batch = await this.getMutableBatch(userId, batchId);
    if (batch.status !== 'DRAFT') {
      throw new BadRequestException('Only draft batches can be marked ready');
    }
    const count = await this.prisma.produceRecord.count({ where: { batchId } });
    if (count === 0) {
      throw new BadRequestException('Batch has no produce records');
    }
    await this.prisma.$transaction([
      this.prisma.batch.update({
        where: { id: batchId },
        data: { status: 'READY_FOR_SALE' },
      }),
      this.prisma.batchActivity.create({
        data: { batchId, message: 'Marked ready for sale' },
      }),
    ]);
    return this.getDetail(userId, batchId);
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  /** A batch can only be mutated (records added/removed) before invoicing. */
  private async getMutableBatch(userId: string, batchId: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      include: { cooperative: true },
    });
    if (!batch) throw new NotFoundException('Batch not found');
    if (batch.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your batch');
    }
    if (batch.status !== 'DRAFT' && batch.status !== 'READY_FOR_SALE') {
      throw new BadRequestException(
        `Batch is ${batch.status} and can no longer be edited`,
      );
    }
    return batch;
  }

  private assertAssignable(
    records: ProduceRecord[],
    requestedIds: string[],
    cooperativeId: string,
  ) {
    if (records.length !== requestedIds.length) {
      throw new BadRequestException('One or more produce records not found');
    }
    for (const r of records) {
      if (r.cooperativeId !== cooperativeId) {
        throw new BadRequestException('Record belongs to another cooperative');
      }
      if (r.status !== 'AVAILABLE') {
        throw new BadRequestException(
          `Record ${r.id} is already ${r.status.toLowerCase()}`,
        );
      }
    }
  }

  /** All records in a batch must share one crop and one unit. */
  private assertUniform(records: ProduceRecord[]) {
    const crop = records[0]?.crop;
    const unit = records[0]?.unit;
    for (const r of records) {
      if (r.crop !== crop) {
        throw new BadRequestException('All records must be the same crop');
      }
      if (r.unit !== unit) {
        throw new BadRequestException('All records must use the same unit');
      }
    }
    return { crop, unit };
  }

  private async nextBatchNumber(cooperativeId: string): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 5; attempt++) {
      const count = await this.prisma.batch.count({ where: { cooperativeId } });
      const candidate = `BATCH-${year}-${String(count + 1 + attempt).padStart(4, '0')}`;
      const clash = await this.prisma.batch.findUnique({
        where: { batchNumber: candidate },
      });
      if (!clash) return candidate;
    }
    // Fallback: guaranteed-unique suffix
    return `BATCH-${year}-${Date.now()}`;
  }

  private async ensureCooperative(userId: string, id: string) {
    const coop = await this.prisma.cooperative.findUnique({ where: { id } });
    if (!coop) throw new NotFoundException('Cooperative not found');
    if (coop.ownerId !== userId) {
      throw new ForbiddenException('Not your cooperative');
    }
    return coop;
  }
}
