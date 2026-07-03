const { QUESTS } = require("../constants")

function listQuests() {
  return QUESTS
}

function getQuest(questId) {
  return QUESTS.find(quest => quest.id === questId) ?? null
}

function pickDailyQuests(random = Math.random, count = 3) {
  const shuffledQuests = [...QUESTS]

  for (let currentIndex = shuffledQuests.length - 1; currentIndex > 0; currentIndex -= 1) {
    const swapIndex = Math.floor(random() * (currentIndex + 1))
    const currentQuest = shuffledQuests[currentIndex]
    shuffledQuests[currentIndex] = shuffledQuests[swapIndex]
    shuffledQuests[swapIndex] = currentQuest
  }

  return shuffledQuests.slice(0, count)
}

module.exports = { getQuest, listQuests, pickDailyQuests }
