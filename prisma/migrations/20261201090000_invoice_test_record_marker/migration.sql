ALTER TABLE "Invoice" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_test_draft_only"
  CHECK (NOT "isTest" OR ("status" = 'DRAFT' AND "invoiceNumber" IS NULL AND "finalisedAt" IS NULL));
