/*
  Warnings:

  - You are about to alter the column `attractionRewardPool` on the `Shop` table. The data in that column could be lost. The data in that column will be cast from `Float` to `Int`.
  - You are about to alter the column `eventSkillPool` on the `Shop` table. The data in that column could be lost. The data in that column will be cast from `Float` to `Int`.
  - You are about to alter the column `menuSkillPool` on the `Shop` table. The data in that column could be lost. The data in that column will be cast from `Float` to `Int`.
  - You are about to alter the column `uniformSkillPool` on the `Shop` table. The data in that column could be lost. The data in that column will be cast from `Float` to `Int`.
  - You are about to alter the column `utilityRewardPool` on the `Shop` table. The data in that column could be lost. The data in that column will be cast from `Float` to `Int`.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Shop" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "attractionRewardPool" INTEGER NOT NULL DEFAULT 0,
    "utilityRewardPool" INTEGER NOT NULL DEFAULT 0,
    "eventSkillPool" INTEGER NOT NULL DEFAULT 0,
    "menuSkillPool" INTEGER NOT NULL DEFAULT 0,
    "uniformSkillPool" INTEGER NOT NULL DEFAULT 0,
    "activeSpecialSkill" TEXT NOT NULL DEFAULT 'NONE',
    "attraction" REAL NOT NULL DEFAULT 1,
    "utility" REAL NOT NULL DEFAULT 1,
    "averageSpend" REAL NOT NULL DEFAULT 100,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Shop" ("activeSpecialSkill", "attraction", "attractionRewardPool", "averageSpend", "createdAt", "eventSkillPool", "id", "menuSkillPool", "name", "uniformSkillPool", "updatedAt", "utility", "utilityRewardPool") SELECT "activeSpecialSkill", "attraction", "attractionRewardPool", "averageSpend", "createdAt", "eventSkillPool", "id", "menuSkillPool", "name", "uniformSkillPool", "updatedAt", "utility", "utilityRewardPool" FROM "Shop";
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
CREATE UNIQUE INDEX "Shop_name_key" ON "Shop"("name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
