-- CreateTable
CREATE TABLE "UptimeCheck" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "component" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "ms" INTEGER,
    "detail" TEXT
);

-- CreateTable
CREATE TABLE "UptimeDay" (
    "component" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "checks" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "slow" INTEGER NOT NULL DEFAULT 0,
    "totalMs" INTEGER NOT NULL DEFAULT 0,
    "maxMs" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("component", "day")
);

-- CreateTable
CREATE TABLE "UptimeIncident" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "component" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL,
    "endedAt" DATETIME,
    "cause" TEXT NOT NULL,
    "emailedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "UptimeCheck_component_at_idx" ON "UptimeCheck"("component", "at");

-- CreateIndex
CREATE INDEX "UptimeCheck_at_idx" ON "UptimeCheck"("at");

-- CreateIndex
CREATE INDEX "UptimeIncident_startedAt_idx" ON "UptimeIncident"("startedAt");

-- CreateIndex
CREATE INDEX "UptimeIncident_component_endedAt_idx" ON "UptimeIncident"("component", "endedAt");
