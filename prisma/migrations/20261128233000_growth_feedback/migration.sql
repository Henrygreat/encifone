-- CreateTable
CREATE TABLE "GrowthFeedback" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "portalUserId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "recommendation" INTEGER NOT NULL,
    "satisfaction" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrowthFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GrowthFeedback_organisationId_createdAt_id_idx" ON "GrowthFeedback"("organisationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "GrowthFeedback_organisationId_clientId_idx" ON "GrowthFeedback"("organisationId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "GrowthFeedback_organisationId_portalUserId_requestKey_key" ON "GrowthFeedback"("organisationId", "portalUserId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "Client_organisationId_id_key" ON "Client"("organisationId", "id");

-- AddForeignKey
ALTER TABLE "GrowthFeedback" ADD CONSTRAINT "GrowthFeedback_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrowthFeedback" ADD CONSTRAINT "GrowthFeedback_organisationId_clientId_fkey" FOREIGN KEY ("organisationId", "clientId") REFERENCES "Client"("organisationId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
