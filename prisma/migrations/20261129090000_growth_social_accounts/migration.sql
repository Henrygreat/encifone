CREATE TABLE "GrowthSocialAccount" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "encryptedToken" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "disabledAt" TIMESTAMP(3),
    CONSTRAINT "GrowthSocialAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GrowthSocialAccount_organisationId_provider_providerAccountId_key"
ON "GrowthSocialAccount"("organisationId", "provider", "providerAccountId");

ALTER TABLE "GrowthSocialAccount" ADD CONSTRAINT "GrowthSocialAccount_organisationId_fkey"
FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
