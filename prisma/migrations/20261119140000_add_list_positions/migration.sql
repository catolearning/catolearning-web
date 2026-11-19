-- Courses, test series and live test series get a place in every list, set by admins (Change order).
-- Each starts in the order the site shows today, so nothing moves until an admin reorders.
ALTER TABLE "Course" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "TestSeries" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "LiveSeries" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Courses: published (and drafts) before coming soon, then oldest first, as the course list was.
UPDATE "Course" SET "position" = (
  SELECT "rank" FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "isComingSoon" ASC, "createdAt" ASC, "id" ASC) - 1 AS "rank" FROM "Course"
  ) AS "ordered" WHERE "ordered"."id" = "Course"."id"
);

UPDATE "TestSeries" SET "position" = (
  SELECT "rank" FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) - 1 AS "rank" FROM "TestSeries"
  ) AS "ordered" WHERE "ordered"."id" = "TestSeries"."id"
);

UPDATE "LiveSeries" SET "position" = (
  SELECT "rank" FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) - 1 AS "rank" FROM "LiveSeries"
  ) AS "ordered" WHERE "ordered"."id" = "LiveSeries"."id"
);
