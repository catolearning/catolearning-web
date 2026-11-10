-- Options are now labelled A–D in the exam and the answer review, so an
-- explanation that pointed at "Option 4" now says "Option D". Matches the
-- text, not an id, so it fixes whichever copy of the test is there.
UPDATE "MockQuestion"
SET "explanation" = replace("explanation", 'Option 4 describes the primary deficit.', 'Option D describes the primary deficit.')
WHERE "explanation" LIKE '%Option 4 describes the primary deficit.%';
