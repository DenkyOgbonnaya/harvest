import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBuyerDto, UpdateBuyerDto } from './dto';

@Injectable()
export class BuyerService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, cooperativeId: string, dto: CreateBuyerDto) {
    await this.ensureCooperative(userId, cooperativeId);
    return this.prisma.buyer.create({
      data: {
        cooperativeId,
        companyName: dto.companyName,
        contactPerson: dto.contactPerson ?? null,
        phone: dto.phone ?? null,
        email: dto.email ?? null,
        address: dto.address ?? null,
      },
    });
  }

  async list(userId: string, cooperativeId: string) {
    await this.ensureCooperative(userId, cooperativeId);
    return this.prisma.buyer.findMany({
      where: { cooperativeId },
      orderBy: { companyName: 'asc' },
    });
  }

  async update(userId: string, id: string, dto: UpdateBuyerDto) {
    await this.getOwnedBuyer(userId, id);
    return this.prisma.buyer.update({
      where: { id },
      data: {
        companyName: dto.companyName,
        contactPerson: dto.contactPerson,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getOwnedBuyer(userId, id);
    await this.prisma.buyer.delete({ where: { id } });
    return { deleted: true };
  }

  private async getOwnedBuyer(userId: string, id: string) {
    const buyer = await this.prisma.buyer.findUnique({
      where: { id },
      include: { cooperative: true },
    });
    if (!buyer) throw new NotFoundException('Buyer not found');
    if (buyer.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your buyer');
    }
    return buyer;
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
