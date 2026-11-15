-- Expenses added automatically from DigitalOcean and bunny.net bills.
ALTER TABLE "Expense" ADD COLUMN "source" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Expense" ADD COLUMN "externalId" TEXT;
ALTER TABLE "Expense" ADD COLUMN "originalAmount" REAL;
ALTER TABLE "Expense" ADD COLUMN "originalCurrency" TEXT;
ALTER TABLE "Expense" ADD COLUMN "exchangeRate" REAL;
CREATE UNIQUE INDEX "Expense_externalId_key" ON "Expense"("externalId");

-- The provider bills already handled (an admin may delete the expense; it isn't added again).
CREATE TABLE "ExpenseImport" (
    "externalId" TEXT NOT NULL PRIMARY KEY,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
