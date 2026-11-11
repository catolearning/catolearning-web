-- CreateTable
CREATE TABLE "BinItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "snapshot" JSONB NOT NULL,
    "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedBy" TEXT,
    "purgeAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "BinItem_purgeAt_idx" ON "BinItem"("purgeAt");
