-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Bundle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Bundle" ("courseIds", "createdAt", "description", "id", "isPublished", "price", "slug", "title") SELECT "courseIds", "createdAt", "description", "id", "isPublished", "price", "slug", "title" FROM "Bundle";
DROP TABLE "Bundle";
ALTER TABLE "new_Bundle" RENAME TO "Bundle";
CREATE UNIQUE INDEX "Bundle_slug_key" ON "Bundle"("slug");
CREATE TABLE "new_LiveSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "exam" TEXT NOT NULL DEFAULT '',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_LiveSeries" ("courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title") SELECT "courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title" FROM "LiveSeries";
DROP TABLE "LiveSeries";
ALTER TABLE "new_LiveSeries" RENAME TO "LiveSeries";
CREATE UNIQUE INDEX "LiveSeries_slug_key" ON "LiveSeries"("slug");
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
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
INSERT INTO "new_MockTest" ("couponCode", "courseId", "createdAt", "description", "durationMinutes", "educatorId", "exam", "id", "instructions", "isPublished", "review", "reviewAt", "reviewNote", "revisionOfId", "sections", "slug", "title") SELECT "couponCode", "courseId", "createdAt", "description", "durationMinutes", "educatorId", "exam", "id", "instructions", "isPublished", "review", "reviewAt", "reviewNote", "revisionOfId", "sections", "slug", "title" FROM "MockTest";
DROP TABLE "MockTest";
ALTER TABLE "new_MockTest" RENAME TO "MockTest";
CREATE UNIQUE INDEX "MockTest_slug_key" ON "MockTest"("slug");
CREATE UNIQUE INDEX "MockTest_revisionOfId_key" ON "MockTest"("revisionOfId");
CREATE TABLE "new_StudyMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "exam" TEXT NOT NULL DEFAULT '',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "content" JSONB NOT NULL DEFAULT '[]',
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_StudyMaterial" ("content", "courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title") SELECT "content", "courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title" FROM "StudyMaterial";
DROP TABLE "StudyMaterial";
ALTER TABLE "new_StudyMaterial" RENAME TO "StudyMaterial";
CREATE UNIQUE INDEX "StudyMaterial_slug_key" ON "StudyMaterial"("slug");
CREATE TABLE "new_TestSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "exam" TEXT NOT NULL DEFAULT '',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "content" JSONB NOT NULL DEFAULT '[]',
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_TestSeries" ("content", "courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title") SELECT "content", "courseIds", "createdAt", "description", "discount", "exam", "id", "isPublished", "position", "price", "slug", "thumbnail", "title" FROM "TestSeries";
DROP TABLE "TestSeries";
ALTER TABLE "new_TestSeries" RENAME TO "TestSeries";
CREATE UNIQUE INDEX "TestSeries_slug_key" ON "TestSeries"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Existing rows: written the way Prisma writes dates (ISO with milliseconds), not SQLite's CURRENT_TIMESTAMP text.
UPDATE "Bundle" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now');
UPDATE "LiveSeries" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now');
UPDATE "MockTest" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now');
UPDATE "StudyMaterial" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now');
UPDATE "TestSeries" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%f+00:00', 'now');
