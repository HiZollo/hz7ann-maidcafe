const DEFAULT_SHOPS = [
  { id: 1, name: '赤淚喫茶 Maid Café' },
  { id: 2, name: '月蝕女僕咖啡' },
  { id: 3, name: '可愛仙女女僕咖啡館' },
  { id: 4, name: '極光碎片 Aurea' },
]

const GAME_CONSTANTS = {
  timeZone: 'Asia/Taipei',
  currency: 'HZC',
  averageSpend: 100,
  transferCost: 1000,
  hospitalCost: 114514,
  hospitalDays: 3,
  baseCheckInPower: 1,
  baseQuestPower: 0.1,
  rewardPools: {
    attractionDivisor: 50000,
    utilityDivisor: 300,
    depreciation: 0.05
  },
  fatigue: {
    warningThreshold: 75,
    criticalThreshold: 100,
    workMultiplier: 5,
    noWorkRecovery: 25
  },
  settlement: {
    kappa: 5,
    sigma: 2,
    steps: 100
  },
  configDefaults: {
    id: 1,
    k: 5,
    alpha: 0.5,
    beta: 2,
    cTotal: 300,
    transferBanned: false
  }
}

const REWARD_POOL_IDS = {
  attraction: 'ATTRACTION',
  utility: 'UTILITY'
}

const REWARD_POOL_TYPES = {
  ATTRACTION: {
    id: 'ATTRACTION',
    name: '店鋪吸引力',
    poolField: 'attractionRewardPool',
    valueField: 'attraction',
    divisor: GAME_CONSTANTS.rewardPools.attractionDivisor
  },
  UTILITY: {
    id: 'UTILITY',
    name: '員工利用率',
    poolField: 'utilityRewardPool',
    valueField: 'utility',
    divisor: GAME_CONSTANTS.rewardPools.utilityDivisor
  }
}

const SPECIAL_SKILL_IDS = {
  none: 'NONE',
  event: 'EVENT',
  newMenu: 'NEW_MENU',
  newUniform: 'NEW_UNIFORM'
}

const SPECIAL_SKILLS = {
  [SPECIAL_SKILL_IDS.event]: {
    id: SPECIAL_SKILL_IDS.event,
    name: '特殊活動日',
    cost: 5000,
    poolField: 'eventSkillPool',
    attractionAdd: 0.3,
    utilityMultiplier: 1,
    priceMultiplier: 1.5
  },
  [SPECIAL_SKILL_IDS.newMenu]: {
    id: SPECIAL_SKILL_IDS.newMenu,
    name: '推出新菜單',
    cost: 7500,
    poolField: 'menuSkillPool',
    attractionAdd: 0,
    utilityMultiplier: 0.8,
    priceMultiplier: 2
  },
  [SPECIAL_SKILL_IDS.newUniform]: {
    id: SPECIAL_SKILL_IDS.newUniform,
    name: '推出新制服',
    cost: 10000,
    poolField: 'uniformSkillPool',
    attractionAdd: 1,
    utilityMultiplier: 0.5,
    priceMultiplier: 2
  }
}

const QUESTS = [
  {
    id: 'stagelight',
    name: '點亮舞台',
    description: '有些舞台上的燈不小心被客人關掉了，店長需要你幫忙把燈全部打開',
    minAmount: 1,
    maxAmount: 3,
  },
  {
    id: 'perform',
    name: '舞蹈表演',
    description: '身為一個女僕，節奏感與反應速度是非常重要的，店長需要你表演一場精彩的舞蹈',
    minAmount: 1,
    maxAmount: 3,
  },
  {
    id: 'shake',
    name: '調配飲料',
    description: '女僕特調是咖啡廳中最經典的飲品，為了滿足客人的個人喜好，你必須幫這杯飲料注入客人想要的魔力值',
    minAmount: 1,
    maxAmount: 2,
  },
  {
    id: 'serve',
    name: '桌邊服務',
    description: '咖啡廳裡充滿了需要各種服務的客人們，你需要以最快的速度完成他們的需求',
    minAmount: 3,
    maxAmount: 5,
  },
  {
    id: 'send_messages',
    name: '和大家聊天',
    description: '活潑的女僕最受大家歡迎了，快在活動專區或聊天室與大家聊聊天吧',
    minAmount: 30,
    maxAmount: 50,
    cooldownMs: 30e3
  }
]


module.exports = { DEFAULT_SHOPS, GAME_CONSTANTS, REWARD_POOL_IDS, REWARD_POOL_TYPES, SPECIAL_SKILL_IDS, SPECIAL_SKILLS, QUESTS }
