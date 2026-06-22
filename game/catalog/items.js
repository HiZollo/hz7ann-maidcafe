const ITEM_CATEGORIES = {
  energyDrink: 'ENERGY_DRINK',
  permanent: 'PERMANENT',
  relaxation: 'RELAXATION'
}

const SHOP_ITEMS = {
  BLUE_BULL: {
    id: 'BLUE_BULL',
    name: '藍牛',
    category: ITEM_CATEGORIES.energyDrink,
    price: 500,
    effects: {
      powerMultiplier: 1.25,
      ignoresFatigue: true,
      fatigueMultiplier: 4
    }
  },
  MONSTER: {
    id: 'MONSTER',
    name: '怪物',
    category: ITEM_CATEGORIES.energyDrink,
    price: 400,
    effects: {
      powerMultiplier: 1.05
    }
  },
  SKINCARE: {
    id: 'SKINCARE',
    name: '保養品',
    category: ITEM_CATEGORIES.permanent,
    price: 300,
    effects: {
      basePowerOffset: 0.01
    }
  },
  COSMETICS: {
    id: 'COSMETICS',
    name: '化妝品',
    category: ITEM_CATEGORIES.permanent,
    price: 580,
    effects: {
      basePowerOffset: 0.02
    }
  },
  TRAINING: {
    id: 'TRAINING',
    name: '員工培訓',
    category: ITEM_CATEGORIES.permanent,
    price: 1650,
    effects: {
      questPowerOffset: 0.02
    }
  },
  MAID_CAFE: {
    id: 'MAID_CAFE',
    name: '去女僕店',
    category: ITEM_CATEGORIES.relaxation,
    price: 1500,
    effects: {
      fatigueDelta: -25
    }
  }, 
  HOST_CLUB: {
    id: 'HOST_CLUB',
    name: '去牛郎店',
    category: ITEM_CATEGORIES.relaxation,
    price: 3500,
    effects: {
      fatigueDelta: -50
    }
  }
}

function listItems() {
  return Object.values(SHOP_ITEMS)
}

function getItem(itemId) {
  return SHOP_ITEMS[itemId] ?? null
}

module.exports = { ITEM_CATEGORIES, SHOP_ITEMS, getItem, listItems }
