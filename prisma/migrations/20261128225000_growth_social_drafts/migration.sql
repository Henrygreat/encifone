-- CreateTable
CREATE TABLE "GrowthSocialDraft" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "plannedDate" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthSocialDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GrowthSocialDraft_organisationId_plannedDate_id_idx" ON "GrowthSocialDraft"("organisationId", "plannedDate", "id");

-- AddForeignKey
ALTER TABLE "GrowthSocialDraft" ADD CONSTRAINT "GrowthSocialDraft_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
