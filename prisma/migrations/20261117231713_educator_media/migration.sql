-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_FileCollection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "educatorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FileCollection_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_FileCollection" ("createdAt", "id", "name") SELECT "createdAt", "id", "name" FROM "FileCollection";
DROP TABLE "FileCollection";
ALTER TABLE "new_FileCollection" RENAME TO "FileCollection";
CREATE UNIQUE INDEX "FileCollection_educatorId_key" ON "FileCollection"("educatorId");
CREATE TABLE "new_Library" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "collectionId" TEXT,
    "videoIds" JSONB NOT NULL DEFAULT '[]',
    "educatorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Library_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Library" ("collectionId", "createdAt", "id", "name", "videoIds") SELECT "collectionId", "createdAt", "id", "name", "videoIds" FROM "Library";
DROP TABLE "Library";
ALTER TABLE "new_Library" RENAME TO "Library";
CREATE UNIQUE INDEX "Library_collectionId_key" ON "Library"("collectionId");
CREATE UNIQUE INDEX "Library_educatorId_key" ON "Library"("educatorId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

