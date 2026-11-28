CREATE TABLE "GrowthAudience" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GrowthAudience_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GrowthAudience_organisationId_name_key" ON "GrowthAudience"("organisationId", "name");
CREATE INDEX "GrowthAudience_organisationId_createdAt_id_idx" ON "GrowthAudience"("organisationId", "createdAt", "id");
ALTER TABLE "GrowthAudience" ADD CONSTRAINT "GrowthAudience_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
