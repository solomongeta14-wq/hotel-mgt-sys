-- CreateEnum
CREATE TYPE "RateRuleType" AS ENUM ('SEASONAL', 'WEEKEND', 'HOLIDAY', 'DATE_SPECIFIC');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('PERCENT', 'FIXED', 'OVERRIDE');

-- CreateEnum
CREATE TYPE "RateChangeStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "RoomCategory" ADD COLUMN     "cancellationPolicy" TEXT NOT NULL DEFAULT 'Free cancellation up to 24 hours before check-in',
ADD COLUMN     "categoryType" TEXT NOT NULL DEFAULT 'DOUBLE',
ADD COLUMN     "childRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "depositPercent" DECIMAL(5,2) NOT NULL DEFAULT 30.0,
ADD COLUMN     "extraBedRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "extraGuestRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "monthlyRate" DECIMAL(12,2),
ADD COLUMN     "serviceChargePercent" DECIMAL(5,2) NOT NULL DEFAULT 10.0,
ADD COLUMN     "taxRatePercent" DECIMAL(5,2) NOT NULL DEFAULT 15.0,
ADD COLUMN     "weeklyRate" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "RateRule" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ruleType" "RateRuleType" NOT NULL,
    "adjustmentType" "AdjustmentType" NOT NULL DEFAULT 'PERCENT',
    "adjustmentValue" DECIMAL(12,2) NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "daysOfWeek" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "priority" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSeeded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Promotion" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT,
    "discountType" "AdjustmentType" NOT NULL DEFAULT 'PERCENT',
    "discountValue" DECIMAL(12,2) NOT NULL,
    "minNights" INTEGER NOT NULL DEFAULT 1,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSeeded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateChangeHistory" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "previousBaseRate" DECIMAL(12,2) NOT NULL,
    "newBaseRate" DECIMAL(12,2) NOT NULL,
    "previousWeeklyRate" DECIMAL(12,2),
    "newWeeklyRate" DECIMAL(12,2),
    "previousMonthlyRate" DECIMAL(12,2),
    "newMonthlyRate" DECIMAL(12,2),
    "reason" TEXT NOT NULL,
    "status" "RateChangeStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "requestedById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateChangeHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RateRule_categoryId_isActive_idx" ON "RateRule"("categoryId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Promotion_code_key" ON "Promotion"("code");

-- CreateIndex
CREATE INDEX "RateChangeHistory_categoryId_createdAt_idx" ON "RateChangeHistory"("categoryId", "createdAt");

-- CreateIndex
CREATE INDEX "RateChangeHistory_status_idx" ON "RateChangeHistory"("status");

-- AddForeignKey
ALTER TABLE "RateRule" ADD CONSTRAINT "RateRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RoomCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RoomCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateChangeHistory" ADD CONSTRAINT "RateChangeHistory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RoomCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateChangeHistory" ADD CONSTRAINT "RateChangeHistory_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RateChangeHistory" ADD CONSTRAINT "RateChangeHistory_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
