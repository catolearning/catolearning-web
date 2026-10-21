-- Playback links are now always signed, so the per-video setting goes.
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Video" ("captions", "chapters", "createdAt", "durationSeconds", "fileName", "fileSizeBytes", "id", "status", "thumbnailFrame", "videoId") SELECT "captions", "chapters", "createdAt", "durationSeconds", "fileName", "fileSizeBytes", "id", "status", "thumbnailFrame", "videoId" FROM "Video";
DROP TABLE "Video";
ALTER TABLE "new_Video" RENAME TO "Video";
CREATE UNIQUE INDEX "Video_videoId_key" ON "Video"("videoId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

