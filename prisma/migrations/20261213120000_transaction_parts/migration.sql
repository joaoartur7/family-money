-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "partOfId" TEXT;

-- CreateIndex
CREATE INDEX "Transaction_partOfId_idx" ON "Transaction"("partOfId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_partOfId_fkey" FOREIGN KEY ("partOfId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
