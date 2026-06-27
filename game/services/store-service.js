const { ITEM_CATEGORIES, getItem, listItems } = require('../catalog/items')
const { getTaipeiDateKey, toDate } = require('../time')
const { ValidationError } = require('../errors')
const { clampFatigue } = require('../math')
const {
  assertEnoughBalance,
  assertNotHospitalized,
  assertNoPendingSettlement,
  buildFatigueRisk,
  calculateProjectedFatigue,
  fatigueConfirmationResponse,
  getPlayerOrThrow,
  shouldRequestFatigueConfirmation
} = require('./helpers')

class StoreService {
  constructor(db) {
    this.db = db
  }

  listItems() {
    return listItems()
  }

  async purchaseItem(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)

    const item = getItem(input.itemId)
    if (!item) throw new ValidationError('商品 ID 不存在。', { itemId: input.itemId })

    const player = await getPlayerOrThrow(this.db, input.playerId)
    
    await assertNoPendingSettlement(this.db, player.id, dateKey)

    const dailyState = await this.db.playerDailyState.findUnique({
      where: {
        playerId_dateKey: {
          playerId: player.id,
          dateKey
        }
      }
    })

    assertNotHospitalized(player, now)
    assertEnoughBalance(player, item.price)
    assertDailyStateNotSettled(dailyState, dateKey)

    if (item.category === ITEM_CATEGORIES.energyDrink) {
      return this.purchaseEnergyDrink({
        item,
        player,
        dailyState,
        dateKey,
        confirmFatigueRisk: input.confirmFatigueRisk
      })
    }

    if (item.category === ITEM_CATEGORIES.permanent) {
      return this.purchasePermanentItem({ item, player })
    }

    if (item.category === ITEM_CATEGORIES.relaxation) {
      return this.purchaseRelaxationItem({ item, player, dailyState, dateKey })
    }

    throw new ValidationError('未知商品類型。', { category: item.category })
  }

  async purchaseEnergyDrink({ item, player, dailyState, dateKey, confirmFatigueRisk }) {
    if (dailyState?.energyDrinkUsed) {
      throw new ValidationError('今天已經使用過能量飲料。', {
        energyDrinkUsed: dailyState.energyDrinkUsed
      })
    }

    const draftState = createDailyStateDraft(player, dailyState)
    draftState.powerMultiplier *= item.effects.powerMultiplier ?? 1
    draftState.ignoresFatigue = draftState.ignoresFatigue || Boolean(item.effects.ignoresFatigue)
    draftState.fatigueMultiplier *= item.effects.fatigueMultiplier ?? 1

    const fatigueRisk = buildFatigueRisk(calculateProjectedFatigue(player, draftState))

    if (shouldRequestFatigueConfirmation(fatigueRisk, confirmFatigueRisk)) {
      return fatigueConfirmationResponse(fatigueRisk)
    }

    const result = await this.db.$transaction(async transaction => {
      const state = await upsertDailyState(transaction, player, dailyState, dateKey, {
        powerMultiplier: draftState.powerMultiplier,
        ignoresFatigue: draftState.ignoresFatigue,
        fatigueMultiplier: draftState.fatigueMultiplier,
        energyDrinkUsed: item.id
      })

      const updatedPlayer = await transaction.player.update({
        where: { id: player.id },
        data: {
          hzcBalance: { decrement: item.price }
        }
      })

      return { state, updatedPlayer }
    })

    return {
      applied: true,
      item,
      player: result.updatedPlayer,
      dailyState: result.state,
      fatigueRisk
    }
  }

  async purchasePermanentItem({ item, player }) {
    const data = {
      hzcBalance: { decrement: item.price }
    }

    if (item.effects.basePowerOffset) {
      data.basePowerOffset = { increment: item.effects.basePowerOffset }
    }

    if (item.effects.questPowerOffset) {
      data.questPowerOffset = { increment: item.effects.questPowerOffset }
    }

    const updatedPlayer = await this.db.player.update({
      where: { id: player.id },
      data
    })

    return {
      applied: true,
      item,
      player: updatedPlayer
    }
  }

  async purchaseRelaxationItem({ item, player, dailyState, dateKey }) {
    if (dailyState?.relaxationUsed) {
      throw new ValidationError('今天已經參加過休閒活動了。', {
        relaxationUsed: dailyState.relaxationUsed
      })
    }

    const nextFatigue = clampFatigue(player.fatigue + item.effects.fatigueDelta)

    const result = await this.db.$transaction(async transaction => {
      const state = await upsertDailyState(transaction, player, dailyState, dateKey, {
        relaxationUsed: item.id
      })

      const updatedPlayer = await transaction.player.update({
        where: { id: player.id },
        data: {
          hzcBalance: { decrement: item.price },
          fatigue: nextFatigue
        }
      })

      return { state, updatedPlayer }
    })

    return {
      applied: true,
      item,
      fatigueDelta: item.effects.fatigueDelta,
      player: result.updatedPlayer,
      dailyState: result.state
    }
  }
}

function createDailyStateDraft(player, dailyState) {
  return {
    basePower: dailyState?.basePower ?? 0,
    powerMultiplier: dailyState?.powerMultiplier ?? 1,
    ignoresFatigue: dailyState?.ignoresFatigue ?? false,
    fatigueMultiplier: dailyState?.fatigueMultiplier ?? 1,
    shopId: dailyState?.shopId ?? player.shopId
  }
}

async function upsertDailyState(transaction, player, dailyState, dateKey, data) {
  if (dailyState) {
    return transaction.playerDailyState.update({
      where: { id: dailyState.id },
      data
    })
  }

  return transaction.playerDailyState.create({
    data: {
      dateKey,
      playerId: player.id,
      shopId: player.shopId,
      ...data
    }
  })
}

function assertDailyStateNotSettled(dailyState, dateKey) {
  if (dailyState?.settled) {
    throw new ValidationError('此日期已結算，不能再購買或使用商品。', { dateKey })
  }
}

module.exports = {
  StoreService
}
