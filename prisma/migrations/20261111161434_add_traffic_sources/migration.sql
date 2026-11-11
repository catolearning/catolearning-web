-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "source" JSONB;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "signupSource" JSONB;
