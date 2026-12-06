-- CreateTable
CREATE TABLE "FamilyPlan" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "status" TEXT,
    "interval" TEXT,
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "prepaidUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanPayment" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "stripeCheckoutSessionId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FamilyPlan_spaceId_key" ON "FamilyPlan"("spaceId");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyPlan_stripeCustomerId_key" ON "FamilyPlan"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyPlan_stripeSubscriptionId_key" ON "FamilyPlan"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "PlanPayment_stripeCheckoutSessionId_key" ON "PlanPayment"("stripeCheckoutSessionId");

-- CreateIndex
CREATE INDEX "PlanPayment_planId_idx" ON "PlanPayment"("planId");

-- AddForeignKey
ALTER TABLE "FamilyPlan" ADD CONSTRAINT "FamilyPlan_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanPayment" ADD CONSTRAINT "PlanPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "FamilyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

