-- CreateTable
CREATE TABLE "LiveTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "entryMinutes" INTEGER NOT NULL DEFAULT 15,
    "isFree" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "testId" TEXT NOT NULL,
    CONSTRAINT "LiveTest_testId_fkey" FOREIGN KEY ("testId") REFERENCES "MockTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LiveRegistration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reminderSentAt" DATETIME,
    "liveTestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "LiveRegistration_liveTestId_fkey" FOREIGN KEY ("liveTestId") REFERENCES "LiveTest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LiveRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TestAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline" DATETIME NOT NULL,
    "submittedAt" DATETIME,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "marked" JSONB NOT NULL DEFAULT '[]',
    "score" REAL,
    "correct" INTEGER,
    "wrong" INTEGER,
    "unattempted" INTEGER,
    "sectionScores" JSONB,
    "testId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "liveTestId" TEXT,
    CONSTRAINT "TestAttempt_testId_fkey" FOREIGN KEY ("testId") REFERENCES "MockTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TestAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TestAttempt_liveTestId_fkey" FOREIGN KEY ("liveTestId") REFERENCES "LiveTest" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_TestAttempt" ("answers", "correct", "deadline", "id", "marked", "score", "sectionScores", "startedAt", "submittedAt", "testId", "unattempted", "userId", "wrong") SELECT "answers", "correct", "deadline", "id", "marked", "score", "sectionScores", "startedAt", "submittedAt", "testId", "unattempted", "userId", "wrong" FROM "TestAttempt";
DROP TABLE "TestAttempt";
ALTER TABLE "new_TestAttempt" RENAME TO "TestAttempt";
CREATE INDEX "TestAttempt_testId_submittedAt_idx" ON "TestAttempt"("testId", "submittedAt");
CREATE INDEX "TestAttempt_userId_testId_idx" ON "TestAttempt"("userId", "testId");
CREATE INDEX "TestAttempt_liveTestId_submittedAt_idx" ON "TestAttempt"("liveTestId", "submittedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "LiveTest_startsAt_idx" ON "LiveTest"("startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRegistration_liveTestId_userId_key" ON "LiveRegistration"("liveTestId", "userId");
