const Big = require('big.js')
const { GAME_CONSTANTS } = require('../constants')
const { ValidationError } = require('../errors')
const { pickDailyQuests, getQuest } = require('../catalog/quests')
const { getTaipeiDateKey, getPreviousTaipeiDateKey, toDate } = require('../time')
const {
  assertEnoughBalance,
  assertIntegerAmount,
  assertPositiveIntegerAmount,
  assertNotHospitalized,
  assertNoPendingSettlement,
  buildFatigueRisk,
  calculateProjectedFatigue,
  fatigueConfirmationResponse,
  getPlayerOrThrow,
  getShopOrThrow,
  shouldRequestFatigueConfirmation
} = require('./helpers')

class PlayerService {
  constructor(db, options = {}) {
    this.db = db
    this.configService = options.configService
    this.random = options.random ?? Math.random
  }

  async registerPlayer(input) {
    if (!input.id) throw new ValidationError('玩家 Discord ID 為必填。')
    if (!input.username) throw new ValidationError('玩家名稱為必填。')
    if (!Number.isInteger(input.shopId)) throw new ValidationError('shopId 必須是整數。')

    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const startingBalance = input.startingBalance ?? 0

    if (!Number.isInteger(startingBalance) || startingBalance < 0) {
      throw new ValidationError('startingBalance 必須是非負整數。', { startingBalance })
    }

    return this.db.$transaction(async transaction => {
      await getShopOrThrow(transaction, input.shopId)

      const existingPlayer = await transaction.player.findUnique({
        where: { id: input.id }
      })

      if (existingPlayer) {
        if (existingPlayer.username === input.username) {
          return existingPlayer
        }

        return transaction.player.update({
          where: { id: input.id },
          data: { username: input.username }
        })
      }

      const newPlayer = await transaction.player.create({
        data: {
          id: input.id,
          username: input.username,
          hzcBalance: startingBalance,
          shopId: input.shopId
        },
        include: {
          shop: true,
        }
      })

      await transaction.playerShopAffiliation.create({
        data: {
          playerId: newPlayer.id,
          shopId: input.shopId,
          startDateKey: dateKey,
          endDateKey: null
        }
      })

      return newPlayer
    })
  }

  async getPlayer(playerId) {
    return getPlayerOrThrow(this.db, playerId, {
      include: {
        shop: true,
        dailyStates: true
      }
    })
  }

  async listPlayers() {
    return this.db.player.findMany({
      include: { shop: true },
      orderBy: { id: 'asc' }
    })
  }

  async setBalance(input) {
    assertIntegerAmount(input.amount);

    const player = await getPlayerOrThrow(this.db, input.playerId);
    const newPlayer = await this.db.$transaction(async transaction => {
      return await transaction.player.update({
        where: { id: input.playerId },
        data: {
          hzcBalance: input.amount,
        }
      })
    });
    return newPlayer;
  }

  async addBalance(input) {
    assertIntegerAmount(input.amount);

    const player = await getPlayerOrThrow(this.db, input.playerId);    
    const newPlayer = await this.db.$transaction(async transaction => {
      return await transaction.player.update({
        where: { id: input.playerId },
        data: {
          hzcBalance: player.hzcBalance + input.amount,
        }
      })
    });
    return newPlayer;
  }

  async getDailyState(playerId, options = {}) {
    const dateKey = options.dateKey ?? getTaipeiDateKey(options.now)
    const player = await getPlayerOrThrow(this.db, playerId, {
      include: {
        dailyStates: {
          where: { dateKey },
          include: { quests: true }
        },
        shop: true
      }
    })

    return {
      player,
      dateKey,
      dailyState: player.dailyStates[0] ?? null
    }
  }

  async checkIn(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const player = await getPlayerOrThrow(this.db, input.playerId)
    const existingState = await this.db.playerDailyState.findUnique({
      where: {
        playerId_dateKey: {
          playerId: player.id,
          dateKey
        }
      }
    })

    assertNotHospitalized(player, now)
    await assertNoPendingSettlement(this.db, player.id, dateKey)

    if (existingState?.checkedIn) {
      throw new ValidationError('玩家今日已簽到。', { playerId: player.id, dateKey })
    }

    const checkInPower = new Big(GAME_CONSTANTS.baseCheckInPower).plus(player.basePowerOffset)
    const nextBasePower = new Big(existingState?.basePower ?? 0)
      .plus(checkInPower)
      .round(4, Big.roundHalfUp)
      .toNumber()

    const draftState = createDraftState(existingState, {
      basePower: nextBasePower,
      powerMultiplier: existingState?.powerMultiplier ?? 1,
      ignoresFatigue: existingState?.ignoresFatigue ?? false,
      fatigueMultiplier: existingState?.fatigueMultiplier ?? 1
    })

    const fatigueRisk = buildFatigueRisk(calculateProjectedFatigue(player, draftState))

    if (shouldRequestFatigueConfirmation(fatigueRisk, input.confirmFatigueRisk)) {
      return fatigueConfirmationResponse(fatigueRisk)
    }

    const assignedQuests = pickDailyQuests(this.random)

    const dailyState = await this.db.$transaction(async transaction => {
      const state = await transaction.playerDailyState.upsert({
        where: {
          playerId_dateKey: {
            playerId: player.id,
            dateKey
          }
        },
        update: {
          checkedIn: true,
          shopId: player.shopId,
          basePower: draftState.basePower
        }, 
        create: {
          dateKey,
          playerId: player.id,
          shopId: player.shopId,
          checkedIn: true,
          basePower: draftState.basePower
        }
      })

      await transaction.dailyQuestAssignment.createMany({
        data: assignedQuests.map(quest => ({
          stateId: state.id,
          questId: quest.id,
          amount: quest.amount
        }))
      })

      await transaction.player.update({
        where: { id: player.id },
        data: { lastCheckIn: now }
      })

      return transaction.playerDailyState.findUnique({
        where: { id: state.id },
        include: { quests: true }
      })
    })

    return {
      applied: true,
      dateKey,
      dailyState,
      quests: assignedQuests,
      fatigueRisk
    }
  }

  async isCheckedIn(player, option) {
    const todayDailyState = await this.getDailyState(player.id, option)
    return !!todayDailyState.dailyState?.checkedIn
  }

  async progressQuest(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const quest = getQuest(input.questId)
    if (!quest) return

    await this.db.$transaction(async (transaction) => {
      const dailyState = await transaction.playerDailyState.findUnique({
        where: {
          playerId_dateKey: { playerId: input.playerId, dateKey }
        },
        include: {
          quests: {
            where: { questId: input.questId, completed: false }
          }
        }
      })

      if (!dailyState || !dailyState.checkedIn || dailyState.quests.length === 0) return

      const assignment = dailyState.quests[0]
      const lastTriggered = assignment.lastTriggeredAt ? new Date(assignment.lastTriggeredAt) : null

      if (lastTriggered && (now - lastTriggered < quest.cooldownMs)) return

      const nextProgress = assignment.progress + (input.increment ?? 1)
      const isCompleted = nextProgress >= assignment.amount

      await transaction.dailyQuestAssignment.update({
        where: { id: assignment.id },
        data: {
          progress: nextProgress,
          lastTriggeredAt: now,
          completed: isCompleted,
          completedAt: isCompleted ? now : null
        }
      })
    })
  }

  async completeQuest(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const player = await getPlayerOrThrow(this.db, input.playerId)
    const dailyState = await this.db.playerDailyState.findUnique({
      where: {
        playerId_dateKey: {
          playerId: player.id,
          dateKey
        }
      },
      include: { quests: true }
    })

    assertNotHospitalized(player, now)

    if (!dailyState?.checkedIn) {
      throw new ValidationError('你今日尚未簽到，這份任務不會算進完成的次數', {
        playerId: player.id,
        dateKey
      })
    }

    const assignment = dailyState.quests.find(quest => quest.questId === input.questId)
    if (!getQuest(input.questId)) throw new ValidationError('任務 ID 不存在', { questId: input.questId })
    if (!assignment) throw new ValidationError('這份任務不在你今日的配發清單中', { questId: input.questId })
    if (assignment.completed) throw new ValidationError('你已經完成這項任務了', { questId: input.questId })
    if (assignment.claimed) throw new ValidationError('你已經領取這項任務的獎勵了', { questId: input.questId })

    const updatedAssigement = await this.db.$transaction(async transaction => {
      return transaction.dailyQuestAssignment.update({
        where: { id: assignment.id },
        data: {
          completed: true,
          completedAt: now
        }
      })
    })

    return {
      dateKey,
      questAssigement: updatedAssigement,
    }
  }

  async claimQuest(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const player = await getPlayerOrThrow(this.db, input.playerId)
    const dailyState = await this.db.playerDailyState.findUnique({
      where: {
        playerId_dateKey: {
          playerId: player.id,
          dateKey
        }
      },
      include: { quests: true }
    })

    assertNotHospitalized(player, now)

    if (!dailyState?.checkedIn) {
      throw new ValidationError('你今日尚未簽到，不能領取店長交派的任務獎勵', {
        playerId: player.id,
        dateKey
      })
    }

    const assignment = dailyState.quests.find(quest => quest.questId === input.questId)
    if (!getQuest(input.questId)) throw new ValidationError('任務 ID 不存在', { questId: input.questId })
    if (!assignment) throw new ValidationError('這份任務不在你今日的配發清單中', { questId: input.questId })
    if (!assignment.completed) throw new ValidationError('你尚未完成這項任務', { questId: input.questId })
    if (assignment.claimed) throw new ValidationError('你已經領取這項任務的獎勵了', { questId: input.questId })

    const questPower = new Big(GAME_CONSTANTS.baseQuestPower).plus(player.questPowerOffset)
    const nextBasePower = new Big(dailyState.basePower)
      .plus(questPower)
      .round(4, Big.roundHalfUp)
      .toNumber()

    const draftState = createDraftState(dailyState, {
      basePower: nextBasePower
    })
    const fatigueRisk = buildFatigueRisk(calculateProjectedFatigue(player, draftState))
    if (shouldRequestFatigueConfirmation(fatigueRisk, input.confirmFatigueRisk)) {
      return fatigueConfirmationResponse(fatigueRisk)
    }

    const updatedState = await this.db.$transaction(async transaction => {
      await transaction.dailyQuestAssignment.update({
        where: { id: assignment.id },
        data: {
          claimed: true,
          claimedAt: now
        }
      })

      return transaction.playerDailyState.update({
        where: { id: dailyState.id },
        data: { basePower: draftState.basePower },
        include: { quests: true }
      })
    })

    return {
      applied: true,
      dateKey,
      quest: getQuest(input.questId),
      dailyState: updatedState,
      fatigueRisk
    }
  }

  async transferShop(input) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getTaipeiDateKey(now)
    const yesterdayDateKey = getPreviousTaipeiDateKey(now)
    const config = await this.configService.getConfig()

    if (config.transferBanned) {
      throw new ValidationError('GM 目前禁止轉生。')
    }
    assertPositiveIntegerAmount(GAME_CONSTANTS.transferCost, 'transferCost')

    return this.db.$transaction(async transaction => {
      const player = await getPlayerOrThrow(transaction, input.playerId)
      const dailyState = await transaction.playerDailyState.findUnique({
        where: {
          playerId_dateKey: {
            playerId: player.id,
            dateKey
          }
        }
      })

      assertNotHospitalized(player, now)
      await assertNoPendingSettlement(transaction, player.id, dateKey)
      await getShopOrThrow(transaction, input.targetShopId)

      if (dailyState?.checkedIn) {
        throw new ValidationError('簽到後不可轉生，請於簽到前操作。', {
          playerId: player.id,
          dateKey
        })
      }

      if (player.shopId === input.targetShopId) {
        throw new ValidationError('玩家已在目標店鋪。', { shopId: input.targetShopId })
      }

      assertEnoughBalance(player, GAME_CONSTANTS.transferCost)

      const updatedPlayer = await transaction.player.update({
        where: { id: player.id },
        data: {
          shopId: input.targetShopId,
          hzcBalance: { decrement: GAME_CONSTANTS.transferCost }
        },
        include: { shop: true }
      })

      const currentActive = await transaction.playerShopAffiliation.findFirst({
        where: { playerId: player.id, endDateKey: null }
      })

      if (currentActive) {
        if (currentActive.startDateKey === dateKey) {
          await transaction.playerShopAffiliation.update({
            where: { id: currentActive.id },
            data: { shopId: input.targetShopId }
          })
        } else {
          await transaction.playerShopAffiliation.update({
            where: { id: currentActive.id },
            data: { endDateKey: yesterdayDateKey }
          })

          await transaction.playerShopAffiliation.create({
            data: {
              playerId: player.id,
              shopId: input.targetShopId,
              startDateKey: dateKey,
              endDateKey: null
            }
          })
        }
      } else {
        await transaction.playerShopAffiliation.create({
          data: {
            playerId: player.id,
            shopId: input.targetShopId,
            startDateKey: dateKey,
            endDateKey: null
          }
        })
      }

      if (dailyState) {
        await transaction.playerDailyState.update({
          where: { id: dailyState.id },
          data: { shopId: input.targetShopId }
        })
      }

      return {
        applied: true,
        cost: GAME_CONSTANTS.transferCost,
        player: updatedPlayer
      }
    })
  }
}

function createDraftState(sourceState, overrides = {}) {
  return {
    basePower: overrides.basePower ?? sourceState.basePower,
    powerMultiplier: overrides.powerMultiplier ?? sourceState.powerMultiplier,
    ignoresFatigue: overrides.ignoresFatigue ?? sourceState.ignoresFatigue,
    fatigueMultiplier: overrides.fatigueMultiplier ?? sourceState.fatigueMultiplier
  }
}

module.exports = { PlayerService }
