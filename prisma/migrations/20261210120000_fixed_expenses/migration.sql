-- CreateEnum
CREATE TYPE "RecurrenceKind" AS ENUM ('SUBSCRIPTION', 'BILL', 'FINANCING');

-- CreateEnum
CREATE TYPE "InstallmentMode" AS ENUM ('FIXED', 'SAC', 'ADJUSTABLE');

-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('HOUSE', 'CAR', 'MOTORCYCLE', 'LAND', 'OTHER');

-- AlterTable
ALTER TABLE "Recurrence" ADD COLUMN     "accountId" TEXT,
ADD COLUMN     "annualRateBp" INTEGER,
ADD COLUMN     "assetType" "AssetType",
ADD COLUMN     "downPaymentCents" INTEGER,
ADD COLUMN     "installmentMode" "InstallmentMode",
ADD COLUMN     "installmentTotal" INTEGER,
ADD COLUMN     "kind" "RecurrenceKind" NOT NULL DEFAULT 'SUBSCRIPTION',
ADD COLUMN     "monthlyDecreaseCents" INTEGER,
ADD COLUMN     "paidBeforeCents" INTEGER,
ADD COLUMN     "paidInstallmentsBefore" INTEGER,
ADD COLUMN     "totalValueCents" INTEGER,
ALTER COLUMN "cardId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Recurrence_accountId_idx" ON "Recurrence"("accountId");

-- AddForeignKey
ALTER TABLE "Recurrence" ADD CONSTRAINT "Recurrence_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

