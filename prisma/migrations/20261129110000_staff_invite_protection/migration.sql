ALTER TABLE "Membership"
  ADD COLUMN "inviteTokenHash" TEXT,
  ADD COLUMN "inviteExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Membership_inviteTokenHash_key" ON "Membership" ("inviteTokenHash");
