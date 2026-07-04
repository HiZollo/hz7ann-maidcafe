-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DailyQuestAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stateId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "amount" INTEGER NOT NULL DEFAULT 1,
    "lastTriggeredAt" DATETIME,
    "claimed" BOOLEAN NOT NULL DEFAULT false,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "claimedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyQuestAssignment_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "PlayerDailyState" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DailyQuestAssignment" ("claimed", "claimedAt", "completed", "completedAt", "createdAt", "id", "lastTriggeredAt", "progress", "questId", "stateId") SELECT "claimed", "claimedAt", "completed", "completedAt", "createdAt", "id", "lastTriggeredAt", "progress", "questId", "stateId" FROM "DailyQuestAssignment";
DROP TABLE "DailyQuestAssignment";
ALTER TABLE "new_DailyQuestAssignment" RENAME TO "DailyQuestAssignment";
CREATE UNIQUE INDEX "DailyQuestAssignment_stateId_questId_key" ON "DailyQuestAssignment"("stateId", "questId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
