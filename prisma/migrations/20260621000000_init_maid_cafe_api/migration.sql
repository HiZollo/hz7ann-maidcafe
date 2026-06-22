-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT,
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

-- CreateTable
CREATE TABLE "Shop" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "attractionRewardPool" REAL NOT NULL DEFAULT 0,
    "utilityRewardPool" REAL NOT NULL DEFAULT 0,
    "eventSkillPool" REAL NOT NULL DEFAULT 0,
    "menuSkillPool" REAL NOT NULL DEFAULT 0,
    "uniformSkillPool" REAL NOT NULL DEFAULT 0,
    "activeSpecialSkill" TEXT NOT NULL DEFAULT 'NONE',
    "attraction" REAL NOT NULL DEFAULT 1,
    "utility" REAL NOT NULL DEFAULT 1,
    "averageSpend" REAL NOT NULL DEFAULT 100,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PlayerDailyState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dateKey" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "checkedIn" BOOLEAN NOT NULL DEFAULT false,
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "basePower" REAL NOT NULL DEFAULT 0,
    "powerMultiplier" REAL NOT NULL DEFAULT 1,
    "ignoresFatigue" BOOLEAN NOT NULL DEFAULT false,
    "fatigueMultiplier" REAL NOT NULL DEFAULT 1,
    "energyDrinkUsed" TEXT,
    "relaxationUsed" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlayerDailyState_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlayerDailyState_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DailyQuestAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stateId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyQuestAssignment_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "PlayerDailyState" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ShopSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dateKey" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "playerCount" INTEGER NOT NULL,
    "totalRawPower" REAL NOT NULL,
    "totalActualPower" REAL NOT NULL,
    "marketShare" REAL NOT NULL,
    "efficiency" REAL NOT NULL,
    "expectedCustomers" REAL NOT NULL,
    "actualCustomers" REAL NOT NULL,
    "revenue" INTEGER NOT NULL,
    "averageSpend" REAL NOT NULL,
    "attractionApplied" REAL NOT NULL,
    "utilityApplied" REAL NOT NULL,
    "gammaPrime" REAL NOT NULL,
    "kEffective" REAL NOT NULL,
    "activeSpecialSkill" TEXT NOT NULL DEFAULT 'NONE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopSnapshot_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlayerSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dateKey" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "shopSnapshotId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "rawPower" REAL NOT NULL,
    "actualPower" REAL NOT NULL,
    "fatigueBefore" REAL NOT NULL,
    "fatigueAdded" REAL NOT NULL,
    "fatigueAfter" REAL NOT NULL,
    "salary" INTEGER NOT NULL,
    "hospitalized" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayerSnapshot_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PlayerSnapshot_shopSnapshotId_fkey" FOREIGN KEY ("shopSnapshotId") REFERENCES "ShopSnapshot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SystemConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "k" REAL NOT NULL DEFAULT 5,
    "alpha" REAL NOT NULL DEFAULT 0.5,
    "beta" REAL NOT NULL DEFAULT 2,
    "C_total" REAL NOT NULL DEFAULT 300,
    "transferBanned" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Shop_name_key" ON "Shop"("name");

-- CreateIndex
CREATE INDEX "PlayerDailyState_dateKey_shopId_idx" ON "PlayerDailyState"("dateKey", "shopId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerDailyState_playerId_dateKey_key" ON "PlayerDailyState"("playerId", "dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "DailyQuestAssignment_stateId_questId_key" ON "DailyQuestAssignment"("stateId", "questId");

-- CreateIndex
CREATE INDEX "ShopSnapshot_dateKey_idx" ON "ShopSnapshot"("dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "ShopSnapshot_shopId_dateKey_key" ON "ShopSnapshot"("shopId", "dateKey");

-- CreateIndex
CREATE INDEX "PlayerSnapshot_dateKey_shopId_idx" ON "PlayerSnapshot"("dateKey", "shopId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerSnapshot_playerId_dateKey_key" ON "PlayerSnapshot"("playerId", "dateKey");
