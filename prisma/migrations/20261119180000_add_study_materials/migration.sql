-- Study materials: PDF notes sold as their own product (sections of File Library PDFs), and payments for them.
-- CreateTable
CREATE TABLE "StudyMaterial" (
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL DEFAULT 0
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "adminNotifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "couponId" TEXT,
    "bundleId" TEXT,
    "bundleCourseIds" JSONB,
    "studentId" TEXT,
    "courseId" TEXT,
    "testSeriesId" TEXT,
    "liveSeriesId" TEXT,
    "studyMaterialId" TEXT,
    CONSTRAINT "Payment_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_testSeriesId_fkey" FOREIGN KEY ("testSeriesId") REFERENCES "TestSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_liveSeriesId_fkey" FOREIGN KEY ("liveSeriesId") REFERENCES "LiveSeries" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_studyMaterialId_fkey" FOREIGN KEY ("studyMaterialId") REFERENCES "StudyMaterial" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("adminNotifiedAt", "amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "liveSeriesId", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId", "testSeriesId") SELECT "adminNotifiedAt", "amount", "bundleCourseIds", "bundleId", "couponCode", "couponId", "courseId", "createdAt", "currency", "id", "listPrice", "liveSeriesId", "method", "payerContact", "payerEmail", "paymentDetail", "razorpayOrderId", "razorpayPaymentId", "receiptSentAt", "reminderSentAt", "source", "status", "studentId", "testSeriesId" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE UNIQUE INDEX "Payment_razorpayOrderId_key" ON "Payment"("razorpayOrderId");
CREATE INDEX "Payment_studentId_courseId_idx" ON "Payment"("studentId", "courseId");
CREATE INDEX "Payment_studentId_testSeriesId_idx" ON "Payment"("studentId", "testSeriesId");
CREATE INDEX "Payment_studentId_liveSeriesId_idx" ON "Payment"("studentId", "liveSeriesId");
CREATE INDEX "Payment_studentId_studyMaterialId_idx" ON "Payment"("studentId", "studyMaterialId");
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");
CREATE INDEX "Payment_couponId_status_idx" ON "Payment"("couponId", "status");
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "StudyMaterial_slug_key" ON "StudyMaterial"("slug");

