const { DEFAULT_SHOPS, GAME_CONSTANTS, SPECIAL_SKILL_IDS, SPECIAL_SKILLS } = require('../constants')
const { toDate } = require('../time')
const { ValidationError } = require('../errors')
const { assertEnoughBalance, assertIntegerAmount, assertNotHospitalized, getPlayerOrThrow, getShopOrThrow } = require('./helpers')

const REWARD_POOL_TYPES = {
  ATTRACTION: {
    id: 'ATTRACTION',
    poolField: 'attractionRewardPool',
    valueField: 'attraction',
    divisor: GAME_CONSTANTS.rewardPools.attractionDivisor
  },
  UTILITY: {
    id: 'UTILITY',
    poolField: 'utilityRewardPool',
    valueField: 'utility',
    divisor: GAME_CONSTANTS.rewardPools.utilityDivisor
  }
}

class ShopService {
  constructor(db, options = {}) {
    this.db = db
    this.configService = options.configService
  }

  async initializeGame() {
    const shops = await this.db.$transaction(async transaction => {
      const initializedShops = []

      for (const shopData of DEFAULT_SHOPS) {
        const shop = await transaction.shop.upsert({
          where: { id: shopData.id },
          create: {
            id: shopData.id,
            name: shopData.name,
            attraction: 1,
            utility: 1,
            averageSpend: GAME_CONSTANTS.averageSpend
          },
          update: {
            name: shopData.name
          }
        })

        initializedShops.push(shop)
      }

      return initializedShops
    })

    const config = this.configService ? await this.configService.getConfig() : null

    return { shops, config }
  }

  async listShops() {
    return this.db.shop.findMany({
      include: {
        players: true
      },
      orderBy: { id: 'asc' }
    })
  }

  async getShop(shopId, options = {
    include: {
      players: true,
      snapshots: {
        orderBy: { dateKey: 'desc' },
        take: 10
      }
    }
  }) {
    return getShopOrThrow(this.db, shopId, options)
  }

  async contributeRewardPool(input) {
    const now = toDate(input.now)
    const poolType = REWARD_POOL_TYPES[input.poolType]

    if (!poolType) {
      throw new ValidationError('poolType 必須是 ATTRACTION 或 UTILITY。', {
        poolType: input.poolType
      })
    }

    assertIntegerAmount(input.amount)

    return this.db.$transaction(async transaction => {
      const player = await getPlayerOrThrow(transaction, input.playerId, {
        include: { shop: true }
      })
      const shop = player.shop

      assertNotHospitalized(player, now)
      assertEnoughBalance(player, input.amount)

      const nextPoolAmount = shop[poolType.poolField] + input.amount
      const nextValue = 1 + nextPoolAmount / poolType.divisor

      const updatedShop = await transaction.shop.update({
        where: { id: shop.id },
        data: {
          [poolType.poolField]: nextPoolAmount,
          [poolType.valueField]: nextValue
        }
      })

      const updatedPlayer = await transaction.player.update({
        where: { id: player.id },
        data: {
          hzcBalance: { decrement: input.amount }
        }
      })

      return {
        applied: true,
        poolType: poolType.id,
        amount: input.amount,
        player: updatedPlayer,
        shop: updatedShop
      }
    })
  }

  async contributeSpecialSkill(input) {
    const now = toDate(input.now)
    const skill = SPECIAL_SKILLS[input.skillId]

    if (!skill) {
      throw new ValidationError('skillId 必須是 EVENT、NEW_MENU 或 NEW_UNIFORM。', {
        skillId: input.skillId
      })
    }

    assertIntegerAmount(input.amount)

    return this.db.$transaction(async transaction => {
      const player = await getPlayerOrThrow(transaction, input.playerId, {
        include: { shop: true }
      })
      const shop = player.shop

      assertNotHospitalized(player, now)

      if (shop.activeSpecialSkill !== SPECIAL_SKILL_IDS.none) {
        throw new ValidationError('店鋪已有特殊技能待結算，結算前不能再投入特殊技能池。', {
          activeSpecialSkill: shop.activeSpecialSkill
        })
      }

      const remainingCost = Math.max(skill.cost - shop[skill.poolField], 0)
      const acceptedAmount = Math.min(input.amount, remainingCost)

      if (acceptedAmount <= 0) {
        throw new ValidationError('此特殊技能已達觸發門檻。', { skillId: skill.id })
      }

      assertEnoughBalance(player, acceptedAmount)

      const nextPoolAmount = shop[skill.poolField] + acceptedAmount
      const isTriggered = nextPoolAmount >= skill.cost

      const updatedShop = await transaction.shop.update({
        where: { id: shop.id },
        data: {
          [skill.poolField]: nextPoolAmount,
          activeSpecialSkill: isTriggered ? skill.id : SPECIAL_SKILL_IDS.none
        }
      })

      const updatedPlayer = await transaction.player.update({
        where: { id: player.id },
        data: {
          hzcBalance: { decrement: acceptedAmount }
        }
      })

      return {
        applied: true,
        skill,
        acceptedAmount,
        unusedAmount: input.amount - acceptedAmount,
        triggered: isTriggered,
        player: updatedPlayer,
        shop: updatedShop
      }
    })
  }

  async getRosterOnDate({ shopId, dateKey }) {
    if (!Number.isInteger(shopId)) throw new ValidationError('shopId 必須是整數。')
    if (!dateKey) throw new ValidationError('dateKey 為必填 (YYYY-MM-DD)。')

    const activeAffiliations = await this.db.playerShopAffiliation.findMany({
      where: {
        shopId: shopId,
        startDateKey: { lte: dateKey },
        OR: [
          { endDateKey: null },
          { endDateKey: { gte: dateKey } }
        ]
      },
      include: {
        player: true
      }
    })

    return activeAffiliations.map(aff => aff.player)
  }
}

module.exports = { REWARD_POOL_TYPES, ShopService }
