-- AlterTable
ALTER TABLE "LibraryFile" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Existing files keep their upload order within each collection.
UPDATE "LibraryFile" SET "position" = (
  SELECT COUNT(*) FROM "LibraryFile" AS "earlier"
  WHERE "earlier"."collectionId" = "LibraryFile"."collectionId"
    AND ("earlier"."createdAt" < "LibraryFile"."createdAt" OR ("earlier"."createdAt" = "LibraryFile"."createdAt" AND "earlier"."id" < "LibraryFile"."id"))
);
