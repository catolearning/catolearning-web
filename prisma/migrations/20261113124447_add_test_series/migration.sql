-- CreateTable
CREATE TABLE "TestSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "exam" TEXT NOT NULL DEFAULT '',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "content" JSONB NOT NULL DEFAULT '[]',
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MockTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT NOT NULL DEFAULT '',
    "durationMinutes" INTEGER NOT NULL,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "courseId" TEXT,
    "couponCode" TEXT,
    "exam" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MockTest_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MockTest" ("couponCode", "courseId", "createdAt", "description", "durationMinutes", "id", "instructions", "isPublished", "sections", "slug", "title") SELECT "couponCode", "courseId", "createdAt", "description", "durationMinutes", "id", "instructions", "isPublished", "sections", "slug", "title" FROM "MockTest";
DROP TABLE "MockTest";
ALTER TABLE "new_MockTest" RENAME TO "MockTest";
CREATE UNIQUE INDEX "MockTest_slug_key" ON "MockTest"("slug");
CREATE TABLE "new_Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "payerContact" TEXT,
    "payerEmail" TEXT,
    "paymentDetail" TEXT,
    "listPrice" REAL,
    "couponCode" TEXT,
    "source" JSONB,
    "receiptSentAt" DATETIME,
    "reminderSentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "couponId" TEXT,
    "bundleId" TEXT,
    "bundleCourseIds" JSONB,
    "studentId" TEXT,
    "courseId" TEXT,
    "testSeriesId" TEXT,
    CONSTRAINT "Payment_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_testSeriesId_fkey" FOREIGN KEY ("testSeriesId") REFERENCES "TestSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId") SELECT "amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE UNIQUE INDEX "Payment_razorpayOrderId_key" ON "Payment"("razorpayOrderId");
CREATE INDEX "Payment_studentId_courseId_idx" ON "Payment"("studentId", "courseId");
CREATE INDEX "Payment_studentId_testSeriesId_idx" ON "Payment"("studentId", "testSeriesId");
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");
CREATE INDEX "Payment_couponId_status_idx" ON "Payment"("couponId", "status");
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "TestSeries_slug_key" ON "TestSeries"("slug");

-- The ready-made UGC NET test (shipped by a data migration; matched by its slug, the same on every server) is labelled
-- with its exam, so the mock tests page can group it. Admin edits to other tests are untouched.
UPDATE "MockTest" SET "exam" = 'UGC NET Economics' WHERE "slug" = 'ugc-net-economics-full-mock-test-1' AND "exam" = '';
