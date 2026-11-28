-- CreateTable
CREATE TABLE "GrowthReferralLink" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthReferralLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrowthReferralAttribution" (
    "submissionId" TEXT NOT NULL,
    "referralLinkId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "recipientKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthReferralAttribution_pkey" PRIMARY KEY ("submissionId")
);

-- CreateIndex
CREATE UNIQUE INDEX "GrowthReferralLink_code_key" ON "GrowthReferralLink"("code");

-- CreateIndex
CREATE INDEX "GrowthReferralLink_organisationId_createdAt_id_idx" ON "GrowthReferralLink"("organisationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "GrowthReferralLink_organisationId_clientId_idx" ON "GrowthReferralLink"("organisationId", "clientId");

-- CreateIndex
CREATE INDEX "GrowthReferralLink_organisationId_formId_idx" ON "GrowthReferralLink"("organisationId", "formId");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthReferralLink_id_formId_key" ON "GrowthReferralLink"("id", "formId");

-- CreateIndex
CREATE INDEX "GrowthReferralAttribution_referralLinkId_createdAt_idx" ON "GrowthReferralAttribution"("referralLinkId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthReferralAttribution_formId_recipientKey_key" ON "GrowthReferralAttribution"("formId", "recipientKey");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthForm_organisationId_id_key" ON "GrowthForm"("organisationId", "id");

-- AddForeignKey
ALTER TABLE "GrowthReferralLink" ADD CONSTRAINT "GrowthReferralLink_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthReferralLink" ADD CONSTRAINT "GrowthReferralLink_organisationId_clientId_fkey" FOREIGN KEY ("organisationId", "clientId") REFERENCES "Client"("organisationId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthReferralLink" ADD CONSTRAINT "GrowthReferralLink_organisationId_formId_fkey" FOREIGN KEY ("organisationId", "formId") REFERENCES "GrowthForm"("organisationId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthReferralAttribution" ADD CONSTRAINT "GrowthReferralAttribution_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "GrowthFormSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthReferralAttribution" ADD CONSTRAINT "GrowthReferralAttribution_referralLinkId_formId_fkey" FOREIGN KEY ("referralLinkId", "formId") REFERENCES "GrowthReferralLink"("id", "formId") ON DELETE NO ACTION ON UPDATE CASCADE;
