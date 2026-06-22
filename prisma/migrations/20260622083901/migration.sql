/*
  Warnings:

  - Made the column `username` on table `Player` required. This step will fail if there are existing NULL values in that column.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Player" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "hzcBalance" INTEGER NOT NULL DEFAULT 0,
    "fatigue" REAL NOT NULL DEFAULT 0,
    "basePowerOffset" REAL NOT NULL DEFAULT 0,
    "questPowerOffset" REAL NOT NULL DEFAULT 0,
    "hospitalizedUntil" DATETIME,
    "lastCheckIn" DATETIME,
    "shopId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Player_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Player" ("basePowerOffset", "createdAt", "fatigue", "hospitalizedUntil", "hzcBalance", "id", "lastCheckIn", "questPowerOffset", "shopId", "updatedAt", "username") SELECT "basePowerOffset", "createdAt", "fatigue", "hospitalizedUntil", "hzcBalance", "id", "lastCheckIn", "questPowerOffset", "shopId", "updatedAt", "username" FROM "Player";
DROP TABLE "Player";
ALTER TABLE "new_Player" RENAME TO "Player";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
