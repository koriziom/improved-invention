-- CreateTable
CREATE TABLE "public"."Employee" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT,
    "type" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "homeAddress" TEXT NOT NULL,
    "postcode" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "jobRoleId" TEXT,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."JobRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "JobRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."VisitType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT,
    "defaultEarliestStart" TEXT,
    "defaultLatestEnd" TEXT,
    "defaultDurationMinutes" INTEGER,

    CONSTRAINT "VisitType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WorkingPatternVersion" (
    "id" TEXT NOT NULL,
    "validFrom" TEXT NOT NULL,
    "validTo" TEXT NOT NULL,
    "pattern" JSONB NOT NULL,
    "employeeId" TEXT NOT NULL,

    CONSTRAINT "WorkingPatternVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PatternTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pattern" JSONB NOT NULL,

    CONSTRAINT "PatternTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Client" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "homeAddress" TEXT NOT NULL,
    "postcode" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ClientVisit" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "visitTypeId" TEXT NOT NULL,
    "windowStart" TEXT NOT NULL,
    "windowEnd" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "frequencyPerWeek" INTEGER NOT NULL,
    "daysOfWeek" JSONB NOT NULL,
    "archivedAt" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserPreference" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "wallShowCarers" BOOLEAN NOT NULL DEFAULT true,
    "wallShowStaff" BOOLEAN NOT NULL DEFAULT true,
    "wallShowClients" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Employee_referenceId_key" ON "public"."Employee"("referenceId");

-- CreateIndex
CREATE INDEX "Employee_type_startDate_endDate_idx" ON "public"."Employee"("type", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "Employee_lastName_firstName_idx" ON "public"."Employee"("lastName", "firstName");

-- CreateIndex
CREATE INDEX "Employee_jobRoleId_idx" ON "public"."Employee"("jobRoleId");

-- CreateIndex
CREATE UNIQUE INDEX "JobRole_name_key" ON "public"."JobRole"("name");

-- CreateIndex
CREATE UNIQUE INDEX "VisitType_name_key" ON "public"."VisitType"("name");

-- CreateIndex
CREATE INDEX "VisitType_name_idx" ON "public"."VisitType"("name");

-- CreateIndex
CREATE INDEX "WorkingPatternVersion_employeeId_validFrom_validTo_idx" ON "public"."WorkingPatternVersion"("employeeId", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "PatternTemplate_name_idx" ON "public"."PatternTemplate"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Client_referenceId_key" ON "public"."Client"("referenceId");

-- CreateIndex
CREATE INDEX "Client_startDate_endDate_idx" ON "public"."Client"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "Client_lastName_firstName_idx" ON "public"."Client"("lastName", "firstName");

-- CreateIndex
CREATE INDEX "ClientVisit_clientId_idx" ON "public"."ClientVisit"("clientId");

-- CreateIndex
CREATE INDEX "ClientVisit_visitTypeId_idx" ON "public"."ClientVisit"("visitTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreference_email_key" ON "public"."UserPreference"("email");

-- CreateIndex
CREATE INDEX "UserPreference_email_idx" ON "public"."UserPreference"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "public"."User"("email");

-- AddForeignKey
ALTER TABLE "public"."Employee" ADD CONSTRAINT "Employee_jobRoleId_fkey" FOREIGN KEY ("jobRoleId") REFERENCES "public"."JobRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WorkingPatternVersion" ADD CONSTRAINT "WorkingPatternVersion_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "public"."Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ClientVisit" ADD CONSTRAINT "ClientVisit_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "public"."Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ClientVisit" ADD CONSTRAINT "ClientVisit_visitTypeId_fkey" FOREIGN KEY ("visitTypeId") REFERENCES "public"."VisitType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
