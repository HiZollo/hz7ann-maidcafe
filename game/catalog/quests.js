const { QUESTS } = require("../constants")
const { shuffle } = require("../../utils/shuffle");
const { randomInt } = require("../../utils/randomInt");

function listQuests() {
  return QUESTS
}

function getQuest(questId) {
  return QUESTS.find(quest => quest.id === questId) ?? null
}

function pickDailyQuests(random = Math.random, count = 3) {
  const shuffledQuests = shuffle([...QUESTS]);
  return shuffledQuests.map(quest => ({
    id: quest.id, 
    amount: randomInt(quest.minAmount, quest.maxAmount)
  })).slice(0, count);
}

module.exports = { getQuest, listQuests, pickDailyQuests }
