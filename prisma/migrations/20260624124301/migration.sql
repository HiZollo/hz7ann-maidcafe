-- CreateTable
CREATE TABLE "PlayerShopAffiliation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "playerId" TEXT NOT NULL,
    "shopId" INTEGER NOT NULL,
    "startDateKey" TEXT NOT NULL,
    "endDateKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlayerShopAffiliation_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlayerShopAffiliation_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PlayerShopAffiliation_shopId_startDateKey_endDateKey_idx" ON "PlayerShopAffiliation"("shopId", "startDateKey", "endDateKey");

-- CreateIndex
CREATE INDEX "PlayerShopAffiliation_playerId_idx" ON "PlayerShopAffiliation"("playerId");
