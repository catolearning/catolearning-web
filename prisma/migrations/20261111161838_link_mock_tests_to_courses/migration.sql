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
    CONSTRAINT "MockTest_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MockTest" ("createdAt", "description", "durationMinutes", "id", "instructions", "isPublished", "sections", "slug", "title") SELECT "createdAt", "description", "durationMinutes", "id", "instructions", "isPublished", "sections", "slug", "title" FROM "MockTest";
DROP TABLE "MockTest";
ALTER TABLE "new_MockTest" RENAME TO "MockTest";
CREATE UNIQUE INDEX "MockTest_slug_key" ON "MockTest"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
