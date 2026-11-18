-- One-off: students with no phone number get the one they typed in Razorpay's payment form on their
-- latest paid payment (Payment.payerContact), saved like the app saves numbers (+919847012345).
-- Only Indian mobile numbers in Razorpay's usual shapes are taken; anything else is left alone (the
-- enrollment emails still show it). A number a student already has is never changed.
WITH "candidate" AS (
  SELECT "studentId", "createdAt",
    CASE
      WHEN "payerContact" GLOB '+91[6-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN "payerContact"
      WHEN "payerContact" GLOB '91[6-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN '+' || "payerContact"
      WHEN "payerContact" GLOB '0[6-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN '+91' || substr("payerContact", 2)
      WHEN "payerContact" GLOB '[6-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN '+91' || "payerContact"
    END AS "phone"
  FROM "Payment"
  WHERE "status" = 'paid' AND "studentId" IS NOT NULL AND "payerContact" IS NOT NULL
)
UPDATE "User"
SET "phone" = (
  SELECT "phone" FROM "candidate" WHERE "candidate"."studentId" = "User"."id" AND "candidate"."phone" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 1
)
WHERE "phone" IS NULL
  AND EXISTS (SELECT 1 FROM "candidate" WHERE "candidate"."studentId" = "User"."id" AND "candidate"."phone" IS NOT NULL);
