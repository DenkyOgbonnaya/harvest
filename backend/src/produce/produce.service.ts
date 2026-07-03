import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProduceUnit } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { nairaToKobo } from '../common/money';
import {
  CreateProduceDto,
  ListProduceQuery,
  UpdateProduceDto,
  UpsertMarketPriceDto,
} from './dto';

/** quantity is stored x100; value_kobo = round(unitPriceKobo * quantity / 100). */
export function computeEstimatedValueKobo(
  unitPriceKobo: bigint,
  quantityScaled: number,
): bigint {
  return (unitPriceKobo * BigInt(quantityScaled) + 50n) / 100n;
}

function scaleQuantity(quantity: number): number {
  return Math.round(quantity * 100);
}

@Injectable()
export class ProduceService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, cooperativeId: string, dto: CreateProduceDto) {
    await this.ensureCooperative(userId, cooperativeId);

    const farmer = await this.prisma.farmer.findUnique({
      where: { id: dto.farmerId },
    });
    if (!farmer || farmer.cooperativeId !== cooperativeId) {
      throw new BadRequestException('Farmer not found in this cooperative');
    }

    const unitPriceKobo = await this.resolveUnitPrice(
      cooperativeId,
      dto.crop,
      dto.unit,
      dto.unitPriceNaira,
    );
    const quantityScaled = scaleQuantity(dto.quantity);

    return this.prisma.produceRecord.create({
      data: {
        cooperativeId,
        farmerId: dto.farmerId,
        crop: dto.crop,
        variety: dto.variety ?? null,
        grade: dto.grade,
        quantity: quantityScaled,
        unit: dto.unit,
        warehouse: dto.warehouse ?? null,
        dateReceived: dto.dateReceived
          ? new Date(dto.dateReceived)
          : new Date(),
        notes: dto.notes ?? null,
        unitPriceKobo,
        estimatedValueKobo: computeEstimatedValueKobo(
          unitPriceKobo,
          quantityScaled,
        ),
      },
      include: { farmer: true },
    });
  }

  async list(userId: string, cooperativeId: string, query: ListProduceQuery) {
    await this.ensureCooperative(userId, cooperativeId);

    const where: Prisma.ProduceRecordWhereInput = { cooperativeId };
    if (query.crop) where.crop = query.crop;
    if (query.farmerId) where.farmerId = query.farmerId;
    if (query.status) where.status = query.status;
    if (query.q) {
      const q = query.q.trim();
      where.OR = [
        { crop: { contains: q, mode: 'insensitive' } },
        { warehouse: { contains: q, mode: 'insensitive' } },
        { variety: { contains: q, mode: 'insensitive' } },
        { farmer: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.produceRecord.findMany({
      where,
      orderBy: { dateReceived: 'desc' },
      include: { farmer: true },
    });
  }

  async update(userId: string, id: string, dto: UpdateProduceDto) {
    const record = await this.getOwnedRecord(userId, id);
    if (record.status !== 'AVAILABLE') {
      throw new BadRequestException(
        'Record is assigned to a batch and is read-only',
      );
    }

    const crop = dto.crop ?? record.crop;
    const unit = dto.unit ?? record.unit;
    const quantityScaled =
      dto.quantity != null ? scaleQuantity(dto.quantity) : record.quantity;
    const unitPriceKobo =
      dto.unitPriceNaira != null
        ? nairaToKobo(dto.unitPriceNaira)
        : record.unitPriceKobo;

    return this.prisma.produceRecord.update({
      where: { id },
      data: {
        crop,
        variety: dto.variety !== undefined ? dto.variety : record.variety,
        grade: dto.grade ?? record.grade,
        quantity: quantityScaled,
        unit,
        warehouse:
          dto.warehouse !== undefined ? dto.warehouse : record.warehouse,
        dateReceived: dto.dateReceived
          ? new Date(dto.dateReceived)
          : record.dateReceived,
        notes: dto.notes !== undefined ? dto.notes : record.notes,
        unitPriceKobo,
        estimatedValueKobo: computeEstimatedValueKobo(
          unitPriceKobo,
          quantityScaled,
        ),
      },
      include: { farmer: true },
    });
  }

  async remove(userId: string, id: string) {
    const record = await this.getOwnedRecord(userId, id);
    if (record.status !== 'AVAILABLE') {
      throw new BadRequestException(
        'Record is assigned to a batch and cannot be deleted',
      );
    }
    await this.prisma.produceRecord.delete({ where: { id } });
    return { deleted: true };
  }

  // ── Market prices ──────────────────────────────────────────────────────────

  async listMarketPrices(userId: string, cooperativeId: string) {
    await this.ensureCooperative(userId, cooperativeId);
    return this.prisma.marketPrice.findMany({
      where: { cooperativeId },
      orderBy: [{ crop: 'asc' }, { unit: 'asc' }],
    });
  }

  async upsertMarketPrice(
    userId: string,
    cooperativeId: string,
    dto: UpsertMarketPriceDto,
  ) {
    await this.ensureCooperative(userId, cooperativeId);
    const unitPriceKobo = nairaToKobo(dto.unitPriceNaira);
    return this.prisma.marketPrice.upsert({
      where: {
        cooperativeId_crop_unit: {
          cooperativeId,
          crop: dto.crop,
          unit: dto.unit,
        },
      },
      create: { cooperativeId, crop: dto.crop, unit: dto.unit, unitPriceKobo },
      update: { unitPriceKobo },
    });
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  private async resolveUnitPrice(
    cooperativeId: string,
    crop: string,
    unit: ProduceUnit,
    unitPriceNaira?: number,
  ): Promise<bigint> {
    if (unitPriceNaira != null) return nairaToKobo(unitPriceNaira);
    const market = await this.prisma.marketPrice.findUnique({
      where: { cooperativeId_crop_unit: { cooperativeId, crop, unit } },
    });
    if (!market) {
      throw new BadRequestException(
        `No market price set for ${crop} (${unit}); provide unitPriceNaira`,
      );
    }
    return market.unitPriceKobo;
  }

  private async getOwnedRecord(userId: string, id: string) {
    const record = await this.prisma.produceRecord.findUnique({
      where: { id },
      include: { cooperative: true },
    });
    if (!record) throw new NotFoundException('Produce record not found');
    if (record.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your produce record');
    }
    return record;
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
