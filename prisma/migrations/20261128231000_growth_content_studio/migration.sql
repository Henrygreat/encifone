-- CreateTable
CREATE TABLE "GrowthBrandVoice" (
    "organisationId" TEXT NOT NULL,
    "guidelines" TEXT NOT NULL,

    CONSTRAINT "GrowthBrandVoice_pkey" PRIMARY KEY ("organisationId")
);

-- CreateTable
CREATE TABLE "GrowthContentDraft" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "generated" BOOLEAN NOT NULL DEFAULT false,
    "approvedAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthContentDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GrowthContentDraft_organisationId_createdAt_id_idx" ON "GrowthContentDraft"("organisationId", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "GrowthBrandVoice" ADD CONSTRAINT "GrowthBrandVoice_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthContentDraft" ADD CONSTRAINT "GrowthContentDraft_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
