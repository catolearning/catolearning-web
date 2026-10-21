-- Educators become profiles without a login, and the instructor role goes
-- away. Existing instructors are copied over with the same ids, so courses
-- keep pointing at the right educator. Libraries and videos become one
-- shared pool.
BEGIN;

-- CreateTable
CREATE TABLE "Educator" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "bio" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Educator_pkey" PRIMARY KEY ("id")
);

-- Move instructors into profiles
INSERT INTO "Educator" ("id", "name", "image", "bio", "createdAt")
SELECT "id", COALESCE("name", ''), "image", "bio", "createdAt" FROM "User" WHERE "role" = 'instructor';

-- DropForeignKey
ALTER TABLE "Course" DROP CONSTRAINT "Course_educatorId_fkey";
ALTER TABLE "Library" DROP CONSTRAINT "Library_educatorId_fkey";
ALTER TABLE "Video" DROP CONSTRAINT "Video_educatorId_fkey";

-- DropIndex
DROP INDEX "Library_educatorId_idx";
DROP INDEX "Video_educatorId_idx";

-- AlterTable
ALTER TABLE "Library" DROP COLUMN "educatorId";
ALTER TABLE "Video" DROP COLUMN "educatorId";

-- Instructor accounts are no longer needed (their sessions and accounts cascade)
DELETE FROM "User" WHERE "role" = 'instructor';
ALTER TABLE "User" DROP COLUMN "bio";

-- AlterEnum
CREATE TYPE "Role_new" AS ENUM ('student', 'admin');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'student';

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "Educator"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
