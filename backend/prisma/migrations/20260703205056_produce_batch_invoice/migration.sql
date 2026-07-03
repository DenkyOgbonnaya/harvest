-- CreateEnum
CREATE TYPE "ProduceGrade" AS ENUM ('A', 'B', 'C');

-- CreateEnum
CREATE TYPE "ProduceUnit" AS ENUM ('KG', 'BAGS', 'CRATES', 'TONS');

-- CreateEnum
CREATE TYPE "ProduceStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'SOLD');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('DRAFT', 'READY_FOR_SALE', 'INVOICE_GENERATED', 'AWAITING_PAYMENT', 'PAID', 'SETTLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "Settlement" DROP CONSTRAINT "Settlement_harvestId_fkey";

-- AlterTable
ALTER TABLE "Settlement" ADD COLUMN     "batchId" TEXT,
ADD COLUMN     "invoiceId" TEXT,
ALTER COLUMN "harvestId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "MarketPrice" (
    "id" TEXT NOT NULL,
    "cooperativeId" TEXT NOT NULL,
    "crop" TEXT NOT NULL,
    "unit" "ProduceUnit" NOT NULL,
    "unitPriceKobo" BIGINT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProduceRecord" (
    "id" TEXT NOT NULL,
    "cooperativeId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "crop" TEXT NOT NULL,
    "variety" TEXT,
    "grade" "ProduceGrade" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit" "ProduceUnit" NOT NULL,
    "warehouse" TEXT,
    "dateReceived" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "unitPriceKobo" BIGINT NOT NULL,
    "estimatedValueKobo" BIGINT NOT NULL,
    "status" "ProduceStatus" NOT NULL DEFAULT 'AVAILABLE',
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProduceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL,
    "cooperativeId" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "crop" TEXT NOT NULL,
    "buyerId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BatchActivity" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatchActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Buyer" (
    "id" TEXT NOT NULL,
    "cooperativeId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "contactPerson" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Buyer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "cooperativeId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "unitPriceKobo" BIGINT NOT NULL,
    "discountKobo" BIGINT NOT NULL DEFAULT 0,
    "transportKobo" BIGINT NOT NULL DEFAULT 0,
    "otherChargesKobo" BIGINT NOT NULL DEFAULT 0,
    "subtotalKobo" BIGINT NOT NULL,
    "grandTotalKobo" BIGINT NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "paymentInstructions" TEXT,
    "vaAccountRef" TEXT NOT NULL,
    "vaAccountNumber" TEXT,
    "vaBankName" TEXT,
    "vaWalletId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketPrice_cooperativeId_idx" ON "MarketPrice"("cooperativeId");

-- CreateIndex
CREATE UNIQUE INDEX "MarketPrice_cooperativeId_crop_unit_key" ON "MarketPrice"("cooperativeId", "crop", "unit");

-- CreateIndex
CREATE INDEX "ProduceRecord_cooperativeId_idx" ON "ProduceRecord"("cooperativeId");

-- CreateIndex
CREATE INDEX "ProduceRecord_farmerId_idx" ON "ProduceRecord"("farmerId");

-- CreateIndex
CREATE INDEX "ProduceRecord_batchId_idx" ON "ProduceRecord"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_batchNumber_key" ON "Batch"("batchNumber");

-- CreateIndex
CREATE INDEX "Batch_cooperativeId_idx" ON "Batch"("cooperativeId");

-- CreateIndex
CREATE INDEX "BatchActivity_batchId_idx" ON "BatchActivity"("batchId");

-- CreateIndex
CREATE INDEX "Buyer_cooperativeId_idx" ON "Buyer"("cooperativeId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_batchId_key" ON "Invoice"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_vaAccountRef_key" ON "Invoice"("vaAccountRef");

-- CreateIndex
CREATE INDEX "Invoice_cooperativeId_idx" ON "Invoice"("cooperativeId");

-- CreateIndex
CREATE INDEX "Invoice_buyerId_idx" ON "Invoice"("buyerId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_batchId_key" ON "Settlement"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_invoiceId_key" ON "Settlement"("invoiceId");

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_harvestId_fkey" FOREIGN KEY ("harvestId") REFERENCES "Harvest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketPrice" ADD CONSTRAINT "MarketPrice_cooperativeId_fkey" FOREIGN KEY ("cooperativeId") REFERENCES "Cooperative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProduceRecord" ADD CONSTRAINT "ProduceRecord_cooperativeId_fkey" FOREIGN KEY ("cooperativeId") REFERENCES "Cooperative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProduceRecord" ADD CONSTRAINT "ProduceRecord_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "Farmer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProduceRecord" ADD CONSTRAINT "ProduceRecord_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_cooperativeId_fkey" FOREIGN KEY ("cooperativeId") REFERENCES "Cooperative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchActivity" ADD CONSTRAINT "BatchActivity_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Buyer" ADD CONSTRAINT "Buyer_cooperativeId_fkey" FOREIGN KEY ("cooperativeId") REFERENCES "Cooperative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_cooperativeId_fkey" FOREIGN KEY ("cooperativeId") REFERENCES "Cooperative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

