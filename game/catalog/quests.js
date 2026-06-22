const QUESTS = [
  {
    id: 'serve_omurice',
    name: '送上愛心蛋包飯'
  },
  {
    id: 'clean_tables',
    name: '擦亮大廳餐桌'
  },
  {
    id: 'practice_chant',
    name: '練習萌萌咒語'
  },
  {
    id: 'restock_drinks',
    name: '補滿飲料冰箱'
  },
  {
    id: 'welcome_guests',
    name: '門口迎賓'
  },
  {
    id: 'decorate_desserts',
    name: '裝飾甜點盤'
  }
]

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
