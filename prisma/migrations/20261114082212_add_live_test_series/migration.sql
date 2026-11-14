-- CreateTable
CREATE TABLE "LiveSeries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "exam" TEXT NOT NULL DEFAULT '',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "price" REAL NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LiveTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "entryMinutes" INTEGER NOT NULL DEFAULT 15,
    "isFree" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "testId" TEXT NOT NULL,
    "liveSeriesId" TEXT,
    CONSTRAINT "LiveTest_testId_fkey" FOREIGN KEY ("testId") REFERENCES "MockTest" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LiveTest_liveSeriesId_fkey" FOREIGN KEY ("liveSeriesId") REFERENCES "LiveSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_LiveTest" ("createdAt", "entryMinutes", "id", "isFree", "isPublished", "startsAt", "testId", "title") SELECT "createdAt", "entryMinutes", "id", "isFree", "isPublished", "startsAt", "testId", "title" FROM "LiveTest";
DROP TABLE "LiveTest";
ALTER TABLE "new_LiveTest" RENAME TO "LiveTest";
CREATE INDEX "LiveTest_startsAt_idx" ON "LiveTest"("startsAt");
CREATE INDEX "LiveTest_liveSeriesId_idx" ON "LiveTest"("liveSeriesId");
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
    "liveSeriesId" TEXT,
    CONSTRAINT "Payment_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_testSeriesId_fkey" FOREIGN KEY ("testSeriesId") REFERENCES "TestSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_liveSeriesId_fkey" FOREIGN KEY ("liveSeriesId") REFERENCES "LiveSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId", "testSeriesId") SELECT "amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId", "testSeriesId" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE UNIQUE INDEX "Payment_razorpayOrderId_key" ON "Payment"("razorpayOrderId");
CREATE INDEX "Payment_studentId_courseId_idx" ON "Payment"("studentId", "courseId");
CREATE INDEX "Payment_studentId_testSeriesId_idx" ON "Payment"("studentId", "testSeriesId");
CREATE INDEX "Payment_studentId_liveSeriesId_idx" ON "Payment"("studentId", "liveSeriesId");
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");
CREATE INDEX "Payment_couponId_status_idx" ON "Payment"("couponId", "status");
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "LiveSeries_slug_key" ON "LiveSeries"("slug");

