-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "adminNotifiedAt" DATETIME;

-- CreateTable
CREATE TABLE "EnrollmentAlert" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "mode" TEXT NOT NULL,
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "lastDigestAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EnrollmentAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

