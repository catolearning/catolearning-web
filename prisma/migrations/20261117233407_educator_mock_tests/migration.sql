-- AlterTable
ALTER TABLE "MockQuestion" ADD COLUMN "sourceId" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MockTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT NOT NULL DEFAULT '',
    "durationMinutes" INTEGER NOT NULL,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "courseId" TEXT,
    "couponCode" TEXT,
    "exam" TEXT NOT NULL DEFAULT '',
    "educatorId" TEXT,
    "review" TEXT NOT NULL DEFAULT 'none',
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewAt" DATETIME,
    "revisionOfId" TEXT,
    CONSTRAINT "MockTest_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MockTest_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MockTest_revisionOfId_fkey" FOREIGN KEY ("revisionOfId") REFERENCES "MockTest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_MockTest" ("couponCode", "courseId", "createdAt", "description", "durationMinutes", "exam", "id", "instructions", "isPublished", "sections", "slug", "title") SELECT "couponCode", "courseId", "createdAt", "description", "durationMinutes", "exam", "id", "instructions", "isPublished", "sections", "slug", "title" FROM "MockTest";
DROP TABLE "MockTest";
ALTER TABLE "new_MockTest" RENAME TO "MockTest";
CREATE UNIQUE INDEX "MockTest_slug_key" ON "MockTest"("slug");
CREATE UNIQUE INDEX "MockTest_revisionOfId_key" ON "MockTest"("revisionOfId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

