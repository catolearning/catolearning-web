-- AlterTable
ALTER TABLE "Course" ADD COLUMN "validityMonths" INTEGER;

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN "expiresAt" DATETIME;
