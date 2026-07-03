import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NombaService } from '../nomba/nomba.service';
import {
  CreateContributionDto,
  CreateCooperativeDto,
  CreateFarmerDto,
  CreateHarvestDto,
} from './dto';

/** Nomba requires accountName length 8-64; pad short names deterministically. */
function ensureAccountName(name: string): string {
  let out = name;
  while (out.length < 8) out += ' Harvest';
  return out.slice(0, 64);
}

@Injectable()
export class CooperativeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nomba: NombaService,
  ) {}

  async createCooperative(dto: CreateCooperativeDto) {
    const accountRef = `harvest-pool-${randomUUID()}`;
    const va = await this.nomba.provisionVirtualAccount({
      accountRef,
      accountName: ensureAccountName(`${dto.name} Pool`),
    });
    return this.prisma.cooperative.create({
      data: {
        name: dto.name,
        poolAccountRef: accountRef,
        poolVirtualAccountNumber: va.bankAccountNumber,
        poolBankName: va.bankName,
        poolWalletId: va.walletId ?? null,
      },
    });
  }

  listCooperatives() {
    return this.prisma.cooperative.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { farmers: true, settlements: true } },
      },
    });
  }

  async getCooperative(id: string) {
    const coop = await this.prisma.cooperative.findUnique({
      where: { id },
      include: {
        farmers: { orderBy: { createdAt: 'asc' } },
        harvests: {
          orderBy: { createdAt: 'desc' },
          include: { contributions: true },
        },
      },
    });
    if (!coop) throw new NotFoundException('Cooperative not found');
    return coop;
  }

  async createFarmer(cooperativeId: string, dto: CreateFarmerDto) {
    await this.ensureCooperative(cooperativeId);
    // Verify the destination account and resolve the real account holder name
    // (best-effort; falls back to the entered name).
    const resolvedName = await this.nomba.lookupAccount(
      dto.accountNumber,
      dto.bankCode,
    );
    return this.prisma.farmer.create({
      data: {
        cooperativeId,
        name: dto.name,
        phoneE164: dto.phoneE164,
        accountRef: `harvest-farmer-${randomUUID()}`,
        payoutAccountNumber: dto.accountNumber,
        payoutAccountName: resolvedName ?? dto.name,
        payoutBankCode: dto.bankCode,
      },
    });
  }

  listBanks() {
    return this.nomba.listBanks();
  }

  async lookupAccount(accountNumber: string, bankCode: string) {
    const accountName = await this.nomba.lookupAccount(accountNumber, bankCode);
    return { accountNumber, accountName };
  }

  async createHarvest(cooperativeId: string, dto: CreateHarvestDto) {
    await this.ensureCooperative(cooperativeId);
    return this.prisma.harvest.create({
      data: { cooperativeId, label: dto.label ?? null },
    });
  }

  async getHarvest(id: string) {
    const harvest = await this.prisma.harvest.findUnique({
      where: { id },
      include: {
        contributions: { include: { farmer: true } },
        cooperative: true,
      },
    });
    if (!harvest) throw new NotFoundException('Harvest not found');
    return harvest;
  }

  async addContribution(harvestId: string, dto: CreateContributionDto) {
    const harvest = await this.prisma.harvest.findUnique({
      where: { id: harvestId },
    });
    if (!harvest) throw new NotFoundException('Harvest not found');
    if (harvest.status !== 'OPEN') {
      throw new BadRequestException('Harvest is already settled');
    }
    const farmer = await this.prisma.farmer.findUnique({
      where: { id: dto.farmerId },
    });
    if (!farmer || farmer.cooperativeId !== harvest.cooperativeId) {
      throw new BadRequestException(
        'Farmer not found in this cooperative',
      );
    }
    return this.prisma.contribution.create({
      data: {
        harvestId,
        farmerId: dto.farmerId,
        weightUnits: dto.weightUnits,
      },
    });
  }

  private async ensureCooperative(id: string) {
    const coop = await this.prisma.cooperative.findUnique({ where: { id } });
    if (!coop) throw new NotFoundException('Cooperative not found');
    return coop;
  }
}
