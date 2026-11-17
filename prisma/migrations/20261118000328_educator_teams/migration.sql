-- CreateTable
CREATE TABLE "EducatorTeam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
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
    "teamId" TEXT,
    CONSTRAINT "Educator_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "EducatorTeam" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Educator" ("bio", "createdAt", "id", "image", "name") SELECT "bio", "createdAt", "id", "image", "name" FROM "Educator";
DROP TABLE "Educator";
ALTER TABLE "new_Educator" RENAME TO "Educator";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

