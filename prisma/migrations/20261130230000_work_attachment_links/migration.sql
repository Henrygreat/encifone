CREATE TABLE "WorkAttachment" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "projectId" TEXT,
    "taskId" TEXT,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkAttachment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WorkAttachment_one_parent_check" CHECK (("projectId" IS NULL) <> ("taskId" IS NULL)),
    CONSTRAINT "WorkAttachment_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkAttachment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkAttachment_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "WorkAttachment_organisationId_projectId_idx" ON "WorkAttachment"("organisationId", "projectId");
CREATE INDEX "WorkAttachment_organisationId_taskId_idx" ON "WorkAttachment"("organisationId", "taskId");
