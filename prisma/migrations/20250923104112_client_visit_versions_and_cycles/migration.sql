-- DropIndex
DROP INDEX "public"."ClientVisit_clientId_idx";

-- AlterTable
ALTER TABLE "public"."ClientVisit" ADD COLUMN     "validFrom" TEXT NOT NULL DEFAULT '0001-01-01',
ADD COLUMN     "validTo" TEXT,
ALTER COLUMN "frequencyPerWeek" SET DEFAULT 1;

-- CreateIndex
CREATE INDEX "ClientVisit_clientId_validFrom_validTo_idx" ON "public"."ClientVisit"("clientId", "validFrom", "validTo");
