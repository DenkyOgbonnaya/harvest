import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NombaService } from '../nomba/nomba.service';
import { nairaToKobo } from '../common/money';
import { computeEstimatedValueKobo } from '../produce/produce.service';
import { summarizeBatch } from '../batch/batch.aggregate';
import { GenerateInvoiceDto } from './dto';
import { renderInvoicePdf } from './invoice.pdf';

/** Nomba requires accountName length 8-64; pad short names deterministically. */
function ensureAccountName(name: string): string {
  let out = name;
  while (out.length < 8) out += ' Harvest';
  return out.slice(0, 64);
}

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly nomba: NombaService,
  ) {}

  async generate(userId: string, batchId: string, dto: GenerateInvoiceDto) {
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        cooperative: true,
        produceRecords: { include: { farmer: true } },
      },
    });
    if (!batch) throw new NotFoundException('Batch not found');
    if (batch.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your batch');
    }
    if (batch.status !== 'READY_FOR_SALE') {
      throw new BadRequestException(
        'Batch must be marked ready for sale before invoicing',
      );
    }
    if (batch.produceRecords.length === 0) {
      throw new BadRequestException('Batch has no produce records');
    }

    const buyer = await this.prisma.buyer.findUnique({
      where: { id: dto.buyerId },
    });
    if (!buyer || buyer.cooperativeId !== batch.cooperativeId) {
      throw new BadRequestException('Buyer not found in this cooperative');
    }

    const quantityScaledTotal = batch.produceRecords.reduce(
      (sum, r) => sum + r.quantity,
      0,
    );
    const unitPriceKobo = nairaToKobo(dto.unitPriceNaira);
    const subtotalKobo = computeEstimatedValueKobo(
      unitPriceKobo,
      quantityScaledTotal,
    );
    const discountKobo = nairaToKobo(dto.discountNaira ?? 0);
    const transportKobo = nairaToKobo(dto.transportNaira ?? 0);
    const otherChargesKobo = nairaToKobo(dto.otherChargesNaira ?? 0);
    const grandTotalKobo =
      subtotalKobo - discountKobo + transportKobo + otherChargesKobo;
    if (grandTotalKobo <= 0n) {
      throw new BadRequestException('Grand total must be greater than zero');
    }

    const invoiceNumber = await this.nextInvoiceNumber(batch.cooperativeId);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (dto.dueInDays ?? 14));

    // Provision a dedicated Nomba virtual account the buyer pays into. Works
    // offline via a deterministic mock when Nomba is not configured.
    const vaAccountRef = `harvest-invoice-${randomUUID()}`;
    const va = await this.nomba.provisionVirtualAccount({
      accountRef: vaAccountRef,
      accountName: ensureAccountName(
        `${batch.cooperative.name} ${invoiceNumber}`,
      ),
    });

    const invoice = await this.prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          cooperativeId: batch.cooperativeId,
          batchId: batch.id,
          buyerId: buyer.id,
          invoiceNumber,
          dueDate,
          unitPriceKobo,
          discountKobo,
          transportKobo,
          otherChargesKobo,
          subtotalKobo,
          grandTotalKobo,
          status: 'DRAFT',
          paymentInstructions:
            dto.paymentInstructions ??
            `Transfer ₦${(Number(grandTotalKobo) / 100).toLocaleString('en-US')} to the virtual account below. Payment auto-settles to farmers on receipt.`,
          vaAccountRef,
          vaAccountNumber: va.bankAccountNumber,
          vaBankName: va.bankName,
          vaWalletId: va.walletId ?? null,
        },
      });
      await tx.batch.update({
        where: { id: batch.id },
        data: { status: 'INVOICE_GENERATED', buyerId: buyer.id },
      });
      await tx.batchActivity.create({
        data: {
          batchId: batch.id,
          message: `Invoice ${invoiceNumber} generated for ${buyer.companyName}`,
        },
      });
      return created;
    });

    return this.getDetail(userId, invoice.id);
  }

  async send(userId: string, id: string) {
    const invoice = await this.getOwnedInvoice(userId, id);
    if (invoice.status !== 'DRAFT') {
      throw new BadRequestException('Only draft invoices can be sent');
    }
    await this.prisma.$transaction([
      this.prisma.invoice.update({
        where: { id },
        data: { status: 'SENT' },
      }),
      this.prisma.batch.update({
        where: { id: invoice.batchId },
        data: { status: 'AWAITING_PAYMENT' },
      }),
      this.prisma.batchActivity.create({
        data: {
          batchId: invoice.batchId,
          message: `Invoice ${invoice.invoiceNumber} sent — awaiting payment`,
        },
      }),
    ]);
    return this.getDetail(userId, id);
  }

  async cancel(userId: string, id: string) {
    const invoice = await this.getOwnedInvoice(userId, id);
    if (invoice.status === 'PAID') {
      throw new BadRequestException('Paid invoices cannot be cancelled');
    }
    await this.prisma.$transaction([
      this.prisma.invoice.update({
        where: { id },
        data: { status: 'CANCELLED' },
      }),
      this.prisma.batch.update({
        where: { id: invoice.batchId },
        data: { status: 'READY_FOR_SALE' },
      }),
      this.prisma.batchActivity.create({
        data: {
          batchId: invoice.batchId,
          message: `Invoice ${invoice.invoiceNumber} cancelled`,
        },
      }),
    ]);
    return this.getDetail(userId, id);
  }

  async getDetail(userId: string, id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        cooperative: true,
        buyer: true,
        settlement: { select: { id: true, status: true } },
        batch: {
          include: { produceRecords: { include: { farmer: true } } },
        },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your invoice');
    }
    const { batch, ...rest } = invoice;
    return {
      ...rest,
      batch: { id: batch.id, batchNumber: batch.batchNumber, name: batch.name },
      summary: summarizeBatch(batch.produceRecords),
    };
  }

  async listForCooperative(userId: string, cooperativeId: string) {
    await this.ensureCooperative(userId, cooperativeId);
    return this.prisma.invoice.findMany({
      where: { cooperativeId },
      orderBy: { createdAt: 'desc' },
      include: {
        buyer: true,
        batch: { select: { id: true, batchNumber: true, name: true } },
      },
    });
  }

  async generatePdf(userId: string, id: string): Promise<Buffer> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { cooperative: true, buyer: true, batch: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your invoice');
    }
    return renderInvoicePdf(invoice);
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  private async getOwnedInvoice(userId: string, id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { cooperative: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.cooperative.ownerId !== userId) {
      throw new ForbiddenException('Not your invoice');
    }
    return invoice;
  }

  private async nextInvoiceNumber(cooperativeId: string): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 5; attempt++) {
      const count = await this.prisma.invoice.count({
        where: { cooperativeId },
      });
      const candidate = `INV-${year}-${String(count + 1 + attempt).padStart(4, '0')}`;
      const clash = await this.prisma.invoice.findUnique({
        where: { invoiceNumber: candidate },
      });
      if (!clash) return candidate;
    }
    return `INV-${year}-${Date.now()}`;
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
