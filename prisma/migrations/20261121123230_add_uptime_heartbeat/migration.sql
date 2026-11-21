-- CreateTable
CREATE TABLE "UptimeHeartbeat" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "at" DATETIME NOT NULL,
    "release" TEXT NOT NULL,
    "stopping" BOOLEAN NOT NULL DEFAULT false
);
