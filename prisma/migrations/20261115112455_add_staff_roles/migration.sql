-- Staff roles: what a limited admin may use in the admin panel, page by page.
CREATE TABLE "StaffRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "permissions" JSONB NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "StaffRole_name_key" ON "StaffRole"("name");

-- Added in place (no rebuild of the users table). A role in use can't be deleted.
ALTER TABLE "User" ADD COLUMN "staffRoleId" TEXT REFERENCES "StaffRole" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
