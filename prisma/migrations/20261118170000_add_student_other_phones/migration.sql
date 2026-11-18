-- More numbers per student (a parent's, another of theirs). Added in place rather than rebuilding the User table.
ALTER TABLE "User" ADD COLUMN "otherPhones" JSONB NOT NULL DEFAULT '[]';
