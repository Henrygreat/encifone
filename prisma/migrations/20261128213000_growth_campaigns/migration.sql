-- CreateEnum
CREATE TYPE "GrowthCampaignStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'CANCELLED');

-- CreateTable
CREATE TABLE "GrowthCampaign" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "audienceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "previewText" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "GrowthCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GrowthCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GrowthCampaign_organisationId_createdAt_id_idx" ON "GrowthCampaign"("organisationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "GrowthCampaign_organisationId_audienceId_idx" ON "GrowthCampaign"("organisationId", "audienceId");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthAudience_organisationId_id_key" ON "GrowthAudience"("organisationId", "id");

-- AddForeignKey
ALTER TABLE "GrowthCampaign" ADD CONSTRAINT "GrowthCampaign_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthCampaign" ADD CONSTRAINT "GrowthCampaign_organisationId_audienceId_fkey" FOREIGN KEY ("organisationId", "audienceId") REFERENCES "GrowthAudience"("organisationId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
