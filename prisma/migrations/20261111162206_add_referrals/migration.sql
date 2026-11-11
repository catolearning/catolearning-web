-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Coupon" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "courseIds" JSONB NOT NULL DEFAULT '[]',
    "maxUses" INTEGER,
    "perUserOnce" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" DATETIME,
    "expiresAt" DATETIME,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "label" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "referrerId" TEXT,
    "ownerId" TEXT,
    "rewardForPaymentId" TEXT,
    CONSTRAINT "Coupon_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Coupon_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Coupon" ("code", "courseIds", "createdAt", "expiresAt", "id", "isActive", "kind", "label", "maxUses", "perUserOnce", "startsAt", "value") SELECT "code", "courseIds", "createdAt", "expiresAt", "id", "isActive", "kind", "label", "maxUses", "perUserOnce", "startsAt", "value" FROM "Coupon";
DROP TABLE "Coupon";
ALTER TABLE "new_Coupon" RENAME TO "Coupon";
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
CREATE UNIQUE INDEX "Coupon_referrerId_key" ON "Coupon"("referrerId");
CREATE UNIQUE INDEX "Coupon_rewardForPaymentId_key" ON "Coupon"("rewardForPaymentId");
CREATE INDEX "Coupon_ownerId_idx" ON "Coupon"("ownerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
