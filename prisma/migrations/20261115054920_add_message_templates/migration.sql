-- The email as it was sent, for the admin's Messages page.
ALTER TABLE "OutboundMessage" ADD COLUMN "subject" TEXT;
ALTER TABLE "OutboundMessage" ADD COLUMN "html" TEXT;

-- Admin-edited wording per kind of email (no row: the default wording).
CREATE TABLE "MessageTemplate" (
    "kind" TEXT NOT NULL PRIMARY KEY,
    "subject" TEXT NOT NULL,
    "preheader" TEXT NOT NULL DEFAULT '',
    "heading" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL,
    "buttonLabel" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
