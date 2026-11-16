-- CreateTable
CREATE TABLE "AboutPage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "heading" TEXT NOT NULL DEFAULT '',
    "intro" TEXT NOT NULL DEFAULT '',
    "story" TEXT NOT NULL DEFAULT '',
    "mission" TEXT NOT NULL DEFAULT '',
    "founderName" TEXT NOT NULL DEFAULT '',
    "founderTitle" TEXT NOT NULL DEFAULT '',
    "founderImage" TEXT NOT NULL DEFAULT '',
    "founderMessage" TEXT NOT NULL DEFAULT '',
    "founderLinks" JSONB NOT NULL DEFAULT '[]',
    "teachers" JSONB NOT NULL DEFAULT '[]',
    "teamHeading" TEXT NOT NULL DEFAULT '',
    "team" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" DATETIME NOT NULL
);
