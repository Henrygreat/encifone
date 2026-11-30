ALTER TABLE "InboxConversation" ADD COLUMN "capturedLeadId" TEXT;
CREATE UNIQUE INDEX "InboxConversation_capturedLeadId_key" ON "InboxConversation"("capturedLeadId");
ALTER TABLE "InboxConversation" ADD CONSTRAINT "InboxConversation_capturedLeadId_fkey"
    FOREIGN KEY ("capturedLeadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
