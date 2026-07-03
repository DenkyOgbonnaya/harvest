import {
  BadRequestException,
  ForbiddenException,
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
  ImportFarmerRow,
} from './dto';
import { BankInfo } from '../nomba/nomba.types';

/** Nomba requires accountName length 8-64; pad short names deterministically. */
function ensureAccountName(name: string): string {
  let out = name;
  while (out.length < 8) out += ' Harvest';
  return out.slice(0, 64);
}

/** Coerce common Nigerian phone formats to E.164, or null if invalid. */
function normalizeNgPhone(raw: string): string | null {
  const s = raw.replace(/[^\d+]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s;
  if (/^0\d{10}$/.test(s)) return '+234' + s.slice(1);
  if (/^234\d{10}$/.test(s)) return '+' + s;
  return null;
}

/** Resolve a bank cell (a CBN code or a bank name) to a code, or null. */
function resolveBankCode(raw: string, banks: BankInfo[]): string | null {
  const val = raw.trim();
  if (!val) return null;
  if (banks.some((b) => b.code === val)) return val;
  const low = val.toLowerCase();
  const exact = banks.find((b) => b.name.toLowerCase() === low);
  if (exact) return exact.code;
  const partial = banks.find(
    (b) => low.length >= 3 && b.name.toLowerCase().includes(low),
  );
  return partial ? partial.code : null;
}

@Injectable()
export class CooperativeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nomba: NombaService,
  ) {}

  async createCooperative(userId: string, dto: CreateCooperativeDto) {
    const accountRef = `harvest-pool-${randomUUID()}`;
    const va = await this.nomba.provisionVirtualAccount({
      accountRef,
      accountName: ensureAccountName(`${dto.name} Pool`),
    });
    return this.prisma.cooperative.create({
      data: {
        ownerId: userId,
        name: dto.name,
        cacNumber: dto.cacNumber ?? null,
        state: dto.state,
        lga: dto.lga,
        contactPerson: dto.contactPerson,
        contactPhone: dto.contactPhone,
        contactEmail: dto.contactEmail,
        poolAccountRef: accountRef,
        poolVirtualAccountNumber: va.bankAccountNumber,
        poolBankName: va.bankName,
        poolWalletId: va.walletId ?? null,
      },
    });
  }

  listCooperatives(userId: string) {
    return this.prisma.cooperative.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { farmers: true, settlements: true } },
      },
    });
  }

  async getCooperative(userId: string, id: string) {
    await this.ensureCooperative(userId, id);
    return this.prisma.cooperative.findUnique({
      where: { id },
      include: {
        farmers: { orderBy: { createdAt: 'asc' } },
        harvests: {
          orderBy: { createdAt: 'desc' },
          include: { contributions: true },
        },
      },
    });
  }

  async createFarmer(
    userId: string,
    cooperativeId: string,
    dto: CreateFarmerDto,
  ) {
    await this.ensureCooperative(userId, cooperativeId);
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

  /**
   * Bulk-onboard farmers from a parsed CSV/Excel upload. Each row is validated
   * independently — valid rows are created, invalid rows are returned as errors
   * so the whole import never fails on one bad line.
   */
  async importFarmers(
    userId: string,
    cooperativeId: string,
    rows: ImportFarmerRow[],
  ) {
    await this.ensureCooperative(userId, cooperativeId);
    const banks = await this.nomba.listBanks();

    const created: Array<{ name: string; accountNumber: string }> = [];
    const errors: Array<{ row: number; name: string; reason: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNo = i + 1;
      const name = (r.name ?? '').trim();
      const phoneRaw = (r.phone ?? '').trim();
      const bankRaw = (r.bank ?? '').trim();
      const acct = (r.accountNumber ?? '').replace(/\s+/g, '');
      const label = name || phoneRaw || `Row ${rowNo}`;
      try {
        if (name.length < 2) throw new Error('missing or too-short name');
        const phone = normalizeNgPhone(phoneRaw);
        if (!phone) throw new Error(`invalid phone "${phoneRaw}"`);
        if (!/^\d{10}$/.test(acct)) {
          throw new Error('account number must be 10 digits');
        }
        const bankCode = resolveBankCode(bankRaw, banks);
        if (!bankCode) throw new Error(`unknown bank "${bankRaw}"`);

        const resolvedName = await this.nomba.lookupAccount(acct, bankCode);
        await this.prisma.farmer.create({
          data: {
            cooperativeId,
            name,
            phoneE164: phone,
            accountRef: `harvest-farmer-${randomUUID()}`,
            payoutAccountNumber: acct,
            payoutAccountName: resolvedName ?? name,
            payoutBankCode: bankCode,
          },
        });
        created.push({ name, accountNumber: acct });
      } catch (err) {
        errors.push({
          row: rowNo,
          name: label,
          reason: (err as Error).message,
        });
      }
    }

    return { createdCount: created.length, created, errors };
  }

  listBanks() {
    return this.nomba.listBanks();
  }

  async lookupAccount(accountNumber: string, bankCode: string) {
    const accountName = await this.nomba.lookupAccount(accountNumber, bankCode);
    return { accountNumber, accountName };
  }

  async createHarvest(
    userId: string,
    cooperativeId: string,
    dto: CreateHarvestDto,
  ) {
    await this.ensureCooperative(userId, cooperativeId);
    return this.prisma.harvest.create({
      data: { cooperativeId, label: dto.label ?? null },
    });
  }

  async getHarvest(userId: string, id: string) {
    const harvest = await this.prisma.harvest.findUnique({
      where: { id },
      include: {
        contributions: { include: { farmer: true } },
        cooperative: true,
      },
    });
    if (!harvest) throw new NotFoundException('Harvest not found');
    if (harvest.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your cooperative');
    }
    return harvest;
  }

  async addContribution(
    userId: string,
    harvestId: string,
    dto: CreateContributionDto,
  ) {
    const harvest = await this.prisma.harvest.findUnique({
      where: { id: harvestId },
      include: { cooperative: true },
    });
    if (!harvest) throw new NotFoundException('Harvest not found');
    if (harvest.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your cooperative');
    }
    if (harvest.status !== 'OPEN') {
      throw new BadRequestException('Harvest is already settled');
    }
    const farmer = await this.prisma.farmer.findUnique({
      where: { id: dto.farmerId },
    });
    if (!farmer || farmer.cooperativeId !== harvest.cooperativeId) {
      throw new BadRequestException('Farmer not found in this cooperative');
    }
    return this.prisma.contribution.create({
      data: {
        harvestId,
        farmerId: dto.farmerId,
        weightUnits: dto.weightUnits,
      },
    });
  }

  /** Fetch a cooperative and assert the given user owns it. */
  private async ensureCooperative(userId: string, id: string) {
    const coop = await this.prisma.cooperative.findUnique({ where: { id } });
    if (!coop) throw new NotFoundException('Cooperative not found');
    if (coop.ownerId !== userId) {
      throw new ForbiddenException('Not your cooperative');
    }
    return coop;
  }
}
