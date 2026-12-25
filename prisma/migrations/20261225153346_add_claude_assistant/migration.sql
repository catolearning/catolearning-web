-- AlterTable
ALTER TABLE "AdminActivity" ADD COLUMN "assistantChangeId" TEXT;

-- CreateTable
CREATE TABLE "AssistantConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "accessHash" TEXT NOT NULL,
    "accessExpiresAt" DATETIME NOT NULL,
    "refreshHash" TEXT NOT NULL,
    "refreshExpiresAt" DATETIME NOT NULL,
    "prevRefreshHash" TEXT,
    "rotatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME,
    CONSTRAINT "AssistantConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssistantAuthCode" (
    "codeHash" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "codeChallenge" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "connectionId" TEXT,
    CONSTRAINT "AssistantAuthCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AssistantAuthCode_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "AssistantConnection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AssistantChange" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "steps" JSONB NOT NULL DEFAULT '[]',
    "results" JSONB NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "decidedAt" DATETIME,
    CONSTRAINT "AssistantChange_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AssistantConnection_accessHash_key" ON "AssistantConnection"("accessHash");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantConnection_refreshHash_key" ON "AssistantConnection"("refreshHash");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantConnection_prevRefreshHash_key" ON "AssistantConnection"("prevRefreshHash");

-- CreateIndex
CREATE INDEX "AssistantConnection_userId_idx" ON "AssistantConnection"("userId");

-- CreateIndex
CREATE INDEX "AssistantAuthCode_userId_idx" ON "AssistantAuthCode"("userId");

-- CreateIndex
CREATE INDEX "AssistantAuthCode_connectionId_idx" ON "AssistantAuthCode"("connectionId");

-- CreateIndex
CREATE INDEX "AssistantChange_userId_createdAt_idx" ON "AssistantChange"("userId", "createdAt");
