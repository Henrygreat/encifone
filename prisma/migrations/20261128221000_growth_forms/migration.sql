-- CreateTable
CREATE TABLE "GrowthForm" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "collectCompany" BOOLEAN NOT NULL DEFAULT false,
    "collectPhone" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrowthFormSubmission" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthFormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GrowthForm_publicKey_key" ON "GrowthForm"("publicKey");

-- CreateIndex
CREATE INDEX "GrowthForm_organisationId_createdAt_id_idx" ON "GrowthForm"("organisationId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthFormSubmission_leadId_key" ON "GrowthFormSubmission"("leadId");

-- CreateIndex
CREATE INDEX "GrowthFormSubmission_formId_createdAt_id_idx" ON "GrowthFormSubmission"("formId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthFormSubmission_formId_requestKey_key" ON "GrowthFormSubmission"("formId", "requestKey");

-- AddForeignKey
ALTER TABLE "GrowthForm" ADD CONSTRAINT "GrowthForm_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthFormSubmission" ADD CONSTRAINT "GrowthFormSubmission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "GrowthForm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthFormSubmission" ADD CONSTRAINT "GrowthFormSubmission_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
