-- Adds Course.slug, the readable part of a course's URL (/course/<slug>).
-- Existing courses get one from their title: lower case, and every run of
-- punctuation or spaces becomes one hyphen (the same rule as slugify() in
-- src/shared/lib/slug.ts for these ASCII titles). A clash gets the id's tail.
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
    "courseContent" JSONB NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "educatorId" TEXT NOT NULL,
    CONSTRAINT "Course_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Course" ("courseContent", "courseDescription", "coursePrice", "courseThumbnail", "courseTitle", "createdAt", "discount", "educatorId", "id", "isComingSoon", "isPublished", "slug")
  SELECT "courseContent", "courseDescription", "coursePrice", "courseThumbnail", "courseTitle", "createdAt", "discount", "educatorId", "id", "isComingSoon", "isPublished",
    trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(lower(trim("courseTitle")), '&', '-and-'), ' ', '-'), '/', '-'), '|', '-'), '\', '-'), ':', '-'), ';', '-'), ',', '-'), '.', '-'), '(', '-'), ')', '-'), '[', '-'), ']', '-'), '"', '-'), '''', '-'), '?', '-'), '!', '-'), '+', '-'), '#', '-'), '@', '-'), '*', '-'), '–', '-'), '—', '-'), '_', '-'), '’', '-'), '%', '-'), '=', '-'), '<', '-'), '>', '-'), '	', '-'), '--', '-'), '--', '-'), '--', '-'), '--', '-'), '--', '-'), '-')
  FROM "Course";
-- A title with no usable characters falls back to the id; a repeated slug gets the id's last 6 characters.
UPDATE "new_Course" SET "slug" = "id" WHERE "slug" = '';
UPDATE "new_Course" SET "slug" = "slug" || '-' || substr("id", -6)
  WHERE EXISTS (SELECT 1 FROM "new_Course" AS other WHERE other."slug" = "new_Course"."slug" AND other."id" < "new_Course"."id");
DROP TABLE "Course";
ALTER TABLE "new_Course" RENAME TO "Course";
CREATE UNIQUE INDEX "Course_slug_key" ON "Course"("slug");
CREATE INDEX "Course_educatorId_idx" ON "Course"("educatorId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
