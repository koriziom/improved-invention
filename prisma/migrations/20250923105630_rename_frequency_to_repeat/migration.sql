/*
  Warnings:

  - You are about to drop the column `frequencyPerWeek` on the `ClientVisit` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."ClientVisit" DROP COLUMN "frequencyPerWeek",
ADD COLUMN     "repeatEveryWeeks" INTEGER NOT NULL DEFAULT 1;
