-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Course" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseTitle" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "courseDescription" TEXT NOT NULL,
    "courseThumbnail" TEXT NOT NULL,
    "coursePrice" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isComingSoon" BOOLEAN NOT NULL DEFAULT false,
    "validityMonths" INTEGER,
    "review" TEXT NOT NULL DEFAULT 'none',
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewAt" DATETIME,
    "pendingEdit" JSONB,
    "courseContent" JSONB NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "educatorId" TEXT NOT NULL,
    CONSTRAINT "Course_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Course" ("courseContent", "courseDescription", "coursePrice", "courseThumbnail", "courseTitle", "createdAt", "discount", "educatorId", "id", "isComingSoon", "isPublished", "slug", "validityMonths") SELECT "courseContent", "courseDescription", "coursePrice", "courseThumbnail", "courseTitle", "createdAt", "discount", "educatorId", "id", "isComingSoon", "isPublished", "slug", "validityMonths" FROM "Course";
DROP TABLE "Course";
ALTER TABLE "new_Course" RENAME TO "Course";
CREATE UNIQUE INDEX "Course_slug_key" ON "Course"("slug");
CREATE INDEX "Course_educatorId_idx" ON "Course"("educatorId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
