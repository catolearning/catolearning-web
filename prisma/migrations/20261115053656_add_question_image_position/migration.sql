-- Where a question's image sits: above its text, between text and options (the old layout), or below the options.
ALTER TABLE "MockQuestion" ADD COLUMN "imagePosition" TEXT NOT NULL DEFAULT 'belowText';
