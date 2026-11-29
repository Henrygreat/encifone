ALTER TABLE "GrowthSocialAccount" ADD COLUMN "canPublish" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "GrowthSocialAccount_organisationId_id_key" ON "GrowthSocialAccount" ("organisationId", "id");
CREATE UNIQUE INDEX "GrowthSocialDraft_organisationId_id_key" ON "GrowthSocialDraft" ("organisationId", "id");

CREATE TYPE "GrowthSocialDeliveryStatus" AS ENUM ('SCHEDULED', 'SENDING', 'PUBLISHED', 'FAILED', 'UNKNOWN', 'CANCELLED');
CREATE TABLE "GrowthSocialDelivery" (
  "id" TEXT PRIMARY KEY,
  "organisationId" TEXT NOT NULL,
  "draftId" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "draftRevision" INTEGER NOT NULL,
  "body" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "GrowthSocialDeliveryStatus" NOT NULL DEFAULT 'SCHEDULED',
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "externalId" TEXT,
  "failure" TEXT,
  CONSTRAINT "GrowthSocialDelivery_organisationId_draftId_fkey" FOREIGN KEY ("organisationId", "draftId") REFERENCES "GrowthSocialDraft"("organisationId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GrowthSocialDelivery_organisationId_accountId_fkey" FOREIGN KEY ("organisationId", "accountId") REFERENCES "GrowthSocialAccount"("organisationId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GrowthSocialDelivery_draftId_accountId_key" ON "GrowthSocialDelivery" ("draftId", "accountId");
CREATE INDEX "GrowthSocialDelivery_status_scheduledAt_id_idx" ON "GrowthSocialDelivery" ("status", "scheduledAt", "id");
CREATE INDEX "GrowthSocialDelivery_organisationId_draftId_idx" ON "GrowthSocialDelivery" ("organisationId", "draftId");
