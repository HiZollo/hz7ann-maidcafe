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
  const ret = [];
  const categories = [];
  for (const quest of shuffledQuests) {
    const category = quest.id.split("-")[0];
    if (!categories.includes(category)) {
      ret.push({
        id: quest.id, 
        amount: randomInt(quest.minAmount, quest.maxAmount)
      });
      categories.push(category);
    }
    if (ret.length >= count) break;
  }
  return ret;
}

module.exports = { getQuest, listQuests, pickDailyQuests }
