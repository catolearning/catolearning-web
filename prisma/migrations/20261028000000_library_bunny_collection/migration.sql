-- Libraries now mirror Bunny Stream collections.
-- AlterTable
ALTER TABLE "Library" ADD COLUMN "collectionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Library_collectionId_key" ON "Library"("collectionId");

