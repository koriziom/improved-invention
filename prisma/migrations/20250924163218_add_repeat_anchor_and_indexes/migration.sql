-- AlterTable
ALTER TABLE "public"."ClientVisit" ADD COLUMN     "repeatAnchor" TEXT NOT NULL DEFAULT '0001-01-01',
ALTER COLUMN "daysOfWeek" SET DEFAULT '[]';

-- CreateIndex
CREATE INDEX "ClientVisit_archivedAt_validFrom_validTo_idx" ON "public"."ClientVisit"("archivedAt", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "ClientVisit_clientId_archivedAt_idx" ON "public"."ClientVisit"("clientId", "archivedAt");
