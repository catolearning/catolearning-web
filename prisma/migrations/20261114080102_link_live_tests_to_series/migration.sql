-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LiveTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "entryMinutes" INTEGER NOT NULL DEFAULT 15,
    "isFree" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "testId" TEXT NOT NULL,
    "seriesId" TEXT,
    CONSTRAINT "LiveTest_testId_fkey" FOREIGN KEY ("testId") REFERENCES "MockTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LiveTest_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "TestSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_LiveTest" ("createdAt", "entryMinutes", "id", "isFree", "isPublished", "startsAt", "testId", "title") SELECT "createdAt", "entryMinutes", "id", "isFree", "isPublished", "startsAt", "testId", "title" FROM "LiveTest";
DROP TABLE "LiveTest";
ALTER TABLE "new_LiveTest" RENAME TO "LiveTest";
CREATE INDEX "LiveTest_startsAt_idx" ON "LiveTest"("startsAt");
CREATE INDEX "LiveTest_seriesId_idx" ON "LiveTest"("seriesId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
