const Big = require('big.js')
const { DEFAULT_SHOPS, GAME_CONSTANTS, SPECIAL_SKILL_IDS, SPECIAL_SKILLS } = require('../constants')
const { AlreadySettledError, ValidationError } = require('../errors')
const { clampFatigue, roundMoney, simulateCustomerFlow } = require('../math')
const { getHospitalReleaseTime, getPreviousTaipeiDateKey, toDate } = require('../time')
const { calculateRawPower, calculateActualPower } = require('./helpers')

class SettlementService {
  constructor(db, options = {}) {
    this.db = db
    this.configService = options.configService
    this.random = options.random ?? Math.random
  }

  async settleDay(input = {}) {
    const now = toDate(input.now)
    const dateKey = input.dateKey ?? getPreviousTaipeiDateKey(now)
    const existingSnapshotCount = await this.db.shopSnapshot.count({
      where: { dateKey }
    })

    if (existingSnapshotCount > 0) throw new AlreadySettledError(dateKey)

    const config = await this.configService.getConfig()
    const shops = await this.db.shop.findMany({
      orderBy: { id: 'asc' }
    })

    if (shops.length < DEFAULT_SHOPS.length) {
      throw new ValidationError('固定四家店鋪尚未初始化，請先呼叫 GM initializeGame。')
    }

    const workingStates = await this.db.playerDailyState.findMany({
      where: {
        dateKey,
        checkedIn: true,
        settled: false
      },
      include: {
        player: true,
        quests: true
      }
    })
    const allPlayers = await this.db.player.findMany()
    const playerWorkResults = buildPlayerWorkResults(workingStates)
    const shopSettlementInputs = buildShopSettlementInputs(shops, playerWorkResults, config, input.random ?? this.random)
    const playerResultsByShop = distributeSalaries(shopSettlementInputs, playerWorkResults, dateKey)
    const idlePlayerResults = buildIdlePlayerResults(allPlayers, playerWorkResults, now)

    const persisted = await this.db.$transaction(async transaction => {
      const shopSnapshots = []

      for (const shopInput of shopSettlementInputs) {
        const shopSnapshot = await transaction.shopSnapshot.create({
          data: {
            dateKey,
            shopId: shopInput.shop.id,
            playerCount: shopInput.playerCount,
            totalRawPower: shopInput.totalRawPower,
            totalActualPower: shopInput.totalActualPower,
            marketShare: shopInput.marketShare,
            efficiency: shopInput.efficiency,
            expectedCustomers: shopInput.expectedCustomers,
            actualCustomers: shopInput.actualCustomers,
            revenue: shopInput.revenue,
            averageSpend: shopInput.averageSpend,
            attractionApplied: shopInput.attractionApplied,
            utilityApplied: shopInput.utilityApplied,
            gammaPrime: shopInput.gammaPrime,
            kEffective: shopInput.kEffective,
            activeSpecialSkill: shopInput.activeSpecialSkill
          }
        })

        const shopPlayerResults = playerResultsByShop.get(shopInput.shop.id) ?? []

        for (const playerResult of shopPlayerResults) {
          await transaction.playerSnapshot.create({
            data: {
              dateKey,
              playerId: playerResult.playerId,
              shopSnapshotId: shopSnapshot.id,
              shopId: shopInput.shop.id,
              rawPower: playerResult.rawPower,
              actualPower: playerResult.actualPower,
              fatigueBefore: playerResult.fatigueBefore,
              fatigueAdded: playerResult.fatigueAdded,
              fatigueAfter: playerResult.fatigueAfter,
              salary: playerResult.salary,
              hospitalized: playerResult.hospitalized
            }
          })

          await transaction.player.update({
            where: { id: playerResult.playerId },
            data: {
              hzcBalance: { increment: playerResult.balanceDelta },
              fatigue: playerResult.fatigueAfter,
              hospitalizedUntil: playerResult.hospitalized
                ? getHospitalReleaseTime(dateKey)
                : playerResult.hospitalizedUntil
            }
          })
        }

        await transaction.shop.update({
          where: { id: shopInput.shop.id },
          data: buildPostSettlementShopData(shopInput.shop)
        })

        shopSnapshots.push(shopSnapshot)
      }

      for (const idlePlayerResult of idlePlayerResults) {
        await transaction.player.update({
          where: { id: idlePlayerResult.playerId },
          data: {
            fatigue: idlePlayerResult.fatigueAfter,
            hospitalizedUntil: idlePlayerResult.hospitalizedUntil
          }
        })
      }

      await transaction.playerDailyState.updateMany({
        where: { dateKey },
        data: { settled: true }
      })

      return shopSnapshots
    })

    return {
      applied: true,
      dateKey,
      config,
      shops: shopSettlementInputs,
      players: Array.from(playerResultsByShop.values()).flat(),
      idlePlayers: idlePlayerResults,
      snapshots: persisted
    }
  }

  async getSnapshots(dateKey) {
    return this.db.shopSnapshot.findMany({
      where: { dateKey },
      include: {
        shop: true,
        players: true
      },
      orderBy: { shopId: 'asc' }
    })
  }
}

function buildPlayerWorkResults(workingStates) {
  return workingStates.map(dailyState => {
    const rawPower = calculateRawPower(dailyState)
    const fatigueFactor = dailyState.ignoresFatigue
      ? 1
      : Math.max(0, 1 - dailyState.player.fatigue / 100)

    const actualPower = calculateActualPower(rawPower, fatigueFactor)

    return {
      playerId: dailyState.playerId,
      username: dailyState.player.username,
      balanceBefore: dailyState.player.hzcBalance,
      shopId: dailyState.shopId,
      rawPower,
      actualPower,
      fatigueBefore: dailyState.player.fatigue,
      fatigueMultiplier: dailyState.fatigueMultiplier,
      hospitalizedUntil: dailyState.player.hospitalizedUntil
    }
  })
}

function buildShopSettlementInputs(shops, playerWorkResults, config, random) {
  const workByShop = new Map()

  for (const playerResult of playerWorkResults) {
    const shopResults = workByShop.get(playerResult.shopId) ?? []
    shopResults.push(playerResult)
    workByShop.set(playerResult.shopId, shopResults)
  }

  const preparedShops = shops.map(shop => {
    const shopPlayers = workByShop.get(shop.id) ?? []
    const totalRawPower = sum(shopPlayers.map(playerResult => playerResult.rawPower))
    const totalActualPower = sum(shopPlayers.map(playerResult => playerResult.actualPower))
    const skill = SPECIAL_SKILLS[shop.activeSpecialSkill] ?? null
    const attractionApplied = shop.attraction + (skill?.attractionAdd ?? 0)
    const utilityApplied = shop.utility * (skill?.utilityMultiplier ?? 1)
    const averageSpend = shop.averageSpend * (skill?.priceMultiplier ?? 1)
    const marketWeight = attractionApplied * Math.pow(totalActualPower, config.alpha)

    return {
      shop,
      playerCount: shopPlayers.length,
      totalRawPower,
      totalActualPower,
      attractionApplied,
      utilityApplied,
      averageSpend,
      marketWeight,
      activeSpecialSkill: shop.activeSpecialSkill
    }
  })

  const marketWeightTotal = sum(preparedShops.map(shop => shop.marketWeight))
  const hasNoMarketPower = marketWeightTotal === 0

  return preparedShops.map(shopInput => {
    const marketShare = hasNoMarketPower
      ? 1 / preparedShops.length
      : shopInput.marketWeight / marketWeightTotal
    const gammaPrime = 1 + 0.2 * Math.tanh((shopInput.utilityApplied - 1) / 100)
    const kEffective = config.k * gammaPrime
    const efficiency = calculateEfficiency(shopInput.totalActualPower, config.k, kEffective, gammaPrime, config.beta)
    const expectedCustomers = config.cTotal * marketShare * efficiency
    const actualCustomers = simulateCustomerFlow(expectedCustomers, { random })
    const revenue = roundMoney(shopInput.averageSpend * actualCustomers)

    return {
      ...shopInput,
      marketShare,
      gammaPrime,
      kEffective,
      efficiency,
      expectedCustomers,
      actualCustomers,
      revenue
    }
  })
}

function calculateEfficiency(totalActualPower, baseCapacity, kEffective, gammaPrime, beta) {
  if (totalActualPower <= kEffective) {
    return totalActualPower / baseCapacity
  }

  const overloadRatio = (totalActualPower - kEffective) / kEffective
  return gammaPrime * Math.exp(-beta * overloadRatio ** 2)
}

function distributeSalaries(shopSettlementInputs, playerWorkResults, dateKey) {
  const playerResultsByShop = new Map()

  for (const shopInput of shopSettlementInputs) {
    const shopPlayers = playerWorkResults.filter(playerResult => playerResult.shopId === shopInput.shop.id)
    const playerResults = shopPlayers.map(playerResult => {
      const salary = shopInput.totalActualPower > 0
        ? roundMoney(shopInput.revenue * playerResult.actualPower / shopInput.totalActualPower)
        : 0
      const fatigueAddedBig = new Big(playerResult.rawPower)
        .times(GAME_CONSTANTS.fatigue.workMultiplier)
        .times(playerResult.fatigueMultiplier)
      const fatigueAdded = fatigueAddedBig.round(4, Big.roundHalfUp).toNumber()
      const projectedFatigue = fatigueAddedBig.plus(playerResult.fatigueBefore)
        .round(4, Big.roundHalfUp)
        .toNumber()
      const hospitalized = projectedFatigue > GAME_CONSTANTS.fatigue.criticalThreshold
      const fatigueAfter = hospitalized ? 0 : clampFatigue(projectedFatigue)
      const hospitalCost = hospitalized ? GAME_CONSTANTS.hospitalCost : 0

      return {
        ...playerResult,
        dateKey,
        salary,
        fatigueAdded,
        fatigueAfter,
        hospitalized,
        hospitalCost,
        balanceDelta: salary - hospitalCost,
        hospitalizedUntil: hospitalized ? getHospitalReleaseTime(dateKey) : playerResult.hospitalizedUntil
      }
    })

    playerResultsByShop.set(shopInput.shop.id, playerResults)
  }

  return playerResultsByShop
}

function buildIdlePlayerResults(allPlayers, playerWorkResults, now) {
  const workingPlayerIds = new Set(playerWorkResults.map(playerResult => playerResult.playerId))

  return allPlayers
    .filter(player => !workingPlayerIds.has(player.id))
    .filter(player => player.fatigue > 0 || player.hospitalizedUntil !== null)
    .map(player => {
      const hospitalizedUntil = player.hospitalizedUntil && now >= player.hospitalizedUntil
        ? null
        : player.hospitalizedUntil

      return {
        playerId: player.id,
        fatigueBefore: player.fatigue,
        fatigueAfter: clampFatigue(player.fatigue - GAME_CONSTANTS.fatigue.noWorkRecovery),
        hospitalizedUntil
      }
    })
}

function buildPostSettlementShopData(shop) {
  const depreciationRate = 1 - GAME_CONSTANTS.rewardPools.depreciation
  const attractionRewardPool = Math.round(shop.attractionRewardPool * depreciationRate)
  const utilityRewardPool = Math.round(shop.utilityRewardPool * depreciationRate)
  const data = {
    attractionRewardPool,
    utilityRewardPool,
    attraction: 1 + attractionRewardPool / GAME_CONSTANTS.rewardPools.attractionDivisor,
    utility: 1 + utilityRewardPool / GAME_CONSTANTS.rewardPools.utilityDivisor,
    activeSpecialSkill: SPECIAL_SKILL_IDS.none
  }
  const skill = SPECIAL_SKILLS[shop.activeSpecialSkill]

  if (skill) data[skill.poolField] = 0

  return data
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0)
}

module.exports = { SettlementService }
