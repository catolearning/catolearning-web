-- DropIndex
DROP INDEX "FileCollection_educatorId_key";

-- DropIndex
DROP INDEX "Library_educatorId_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "EducatorTeam";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "LibraryGrant" (
    "libraryId" TEXT NOT NULL,
    "educatorId" TEXT NOT NULL,
    "canUpload" BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY ("libraryId", "educatorId"),
    CONSTRAINT "LibraryGrant_libraryId_fkey" FOREIGN KEY ("libraryId") REFERENCES "Library" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LibraryGrant_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FileCollectionGrant" (
    "collectionId" TEXT NOT NULL,
    "educatorId" TEXT NOT NULL,
    "canUpload" BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY ("collectionId", "educatorId"),
    CONSTRAINT "FileCollectionGrant_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "FileCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FileCollectionGrant_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Educator" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "bio" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "canCreateCollections" BOOLEAN NOT NULL DEFAULT false,
    "canUpload" BOOLEAN NOT NULL DEFAULT false,
    "canEditOwnUploads" BOOLEAN NOT NULL DEFAULT true,
    "uploadsNeedApproval" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_Educator" ("bio", "createdAt", "id", "image", "name") SELECT "bio", "createdAt", "id", "image", "name" FROM "Educator";
DROP TABLE "Educator";
ALTER TABLE "new_Educator" RENAME TO "Educator";
CREATE TABLE "new_LibraryFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploadedById" TEXT,
    "approval" TEXT NOT NULL DEFAULT 'approved',
    "approvalNote" TEXT NOT NULL DEFAULT '',
    "collectionId" TEXT NOT NULL,
    CONSTRAINT "LibraryFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Educator" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "LibraryFile_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "FileCollection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_LibraryFile" ("collectionId", "createdAt", "fileName", "id", "position", "sizeBytes", "title") SELECT "collectionId", "createdAt", "fileName", "id", "position", "sizeBytes", "title" FROM "LibraryFile";
DROP TABLE "LibraryFile";
ALTER TABLE "new_LibraryFile" RENAME TO "LibraryFile";
CREATE INDEX "LibraryFile_collectionId_idx" ON "LibraryFile"("collectionId");
CREATE TABLE "new_Video" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "videoId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'uploading',
    "thumbnailFrame" INTEGER NOT NULL DEFAULT 0,
    "chapters" JSONB NOT NULL DEFAULT '[]',
    "captions" JSONB NOT NULL DEFAULT '[]',
    "uploadedById" TEXT,
    "approval" TEXT NOT NULL DEFAULT 'approved',
    "approvalNote" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Video_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Educator" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Video" ("captions", "chapters", "createdAt", "durationSeconds", "fileName", "fileSizeBytes", "id", "status", "thumbnailFrame", "videoId") SELECT "captions", "chapters", "createdAt", "durationSeconds", "fileName", "fileSizeBytes", "id", "status", "thumbnailFrame", "videoId" FROM "Video";
DROP TABLE "Video";
ALTER TABLE "new_Video" RENAME TO "Video";
CREATE UNIQUE INDEX "Video_videoId_key" ON "Video"("videoId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "LibraryGrant_educatorId_idx" ON "LibraryGrant"("educatorId");

-- CreateIndex
CREATE INDEX "FileCollectionGrant_educatorId_idx" ON "FileCollectionGrant"("educatorId");

-- CreateIndex
CREATE INDEX "FileCollection_educatorId_idx" ON "FileCollection"("educatorId");

-- CreateIndex
CREATE INDEX "Library_educatorId_idx" ON "Library"("educatorId");


-- Educators who already uploaded (into their own "Educator · name" collection, which they now count as
-- having created) keep uploading, and their videos and PDFs are marked as theirs. Earlier uploads stay approved.
UPDATE "Educator" SET "canUpload" = true
WHERE "id" IN (SELECT "educatorId" FROM "Library" WHERE "educatorId" IS NOT NULL UNION SELECT "educatorId" FROM "FileCollection" WHERE "educatorId" IS NOT NULL);
UPDATE "Video" SET "uploadedById" = (
  SELECT l."educatorId" FROM "Library" l, json_each(l."videoIds") j WHERE j.value = "Video"."id" AND l."educatorId" IS NOT NULL LIMIT 1
)
WHERE "id" IN (SELECT j.value FROM "Library" l, json_each(l."videoIds") j WHERE l."educatorId" IS NOT NULL);
UPDATE "LibraryFile" SET "uploadedById" = (SELECT c."educatorId" FROM "FileCollection" c WHERE c."id" = "LibraryFile"."collectionId")
WHERE "collectionId" IN (SELECT "id" FROM "FileCollection" WHERE "educatorId" IS NOT NULL);
