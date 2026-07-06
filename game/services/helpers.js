const Big = require('big.js')
const { GAME_CONSTANTS } = require('../constants')
const { InsufficientFundsError, NotFoundError, PlayerHospitalizedError, ValidationError } = require('../errors')
const { toDate } = require('../time')

function assertPositiveAmount(amount, label = 'amount') {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ValidationError(`${label} 必須是正數。`, { [label]: amount })
  }
}

function assertIntegerAmount(amount, label = 'amount') {
  if (!Number.isInteger(amount)) {
    throw new ValidationError(`${label} 必須是整數 HZC。`, { [label]: amount })
  }
}

function assertPositiveIntegerAmount(amount, label = 'amount') {
  assertIntegerAmount(amount, label)
  assertPositiveAmount(amount, label)
}

function assertEnoughBalance(player, amount) {
  if (player.hzcBalance < amount) {
    throw new InsufficientFundsError(amount, player.hzcBalance)
  }
}

function assertNotHospitalized(player, now = new Date()) {
  const currentTime = toDate(now)

  if (player.hospitalizedUntil && currentTime < player.hospitalizedUntil) {
    throw new PlayerHospitalizedError(player, currentTime)
  }
}

async function assertNoPendingSettlement(db, playerId, currentDateKey) {
  const pendingState = await db.playerDailyState.findFirst({
    where: {
      playerId,
      checkedIn: true,
      settled: false,
      dateKey: { lt: currentDateKey }
    }
  })

  if (pendingState) {
    throw new ValidationError(`還有結算未完成`, { dateKey: pendingState.dateKey })
  }
}

async function getPlayerOrThrow(db, playerId, options = {}) {
  const player = await db.player.findUnique({
    where: { id: playerId },
    ...options
  })

  if (!player) throw new NotFoundError('玩家', { playerId })
  return player
}

async function getShopOrThrow(db, shopId, options = {}) {
  const shop = await db.shop.findUnique({
    where: { id: shopId },
    ...options
  })

  if (!shop) throw new NotFoundError('店鋪', { shopId })
  return shop
}

function calculateRawPower(dailyState) {
  const base = new Big(dailyState.basePower ?? 0)
  const mult = new Big(dailyState.powerMultiplier ?? 1)

  return base.times(mult).round(4, Big.roundHalfUp).toNumber()
}

function calculateActualPower(rawPower, fatigueFactor) {
  return new Big(rawPower)
    .times(fatigueFactor)
    .round(4, Big.roundHalfUp)
    .toNumber()
}

function calculateProjectedFatigue(player, dailyState) {
  const rawPower = calculateRawPower(dailyState)
  const added = new Big(rawPower)
    .times(GAME_CONSTANTS.fatigue.workMultiplier)
    .times(dailyState.fatigueMultiplier ?? 1)

  return new Big(player.fatigue)
    .plus(added)
    .round(4, Big.roundHalfUp)
    .toNumber()
}

function buildFatigueRisk(projectedFatigue) {
  if (projectedFatigue > GAME_CONSTANTS.fatigue.criticalThreshold) {
    return {
      level: 'critical',
      color: 'red',
      requiresConfirmation: true,
      projectedFatigue,
      message: '紅色警戒：結算後疲勞將超過 100，確認後仍可執行，但會有住院風險。'
    }
  }

  if (projectedFatigue > GAME_CONSTANTS.fatigue.warningThreshold) {
    return {
      level: 'warning',
      color: 'yellow',
      requiresConfirmation: true,
      projectedFatigue,
      message: '警告：結算後疲勞將超過 75。'
    }
  }

  return {
    level: 'safe',
    color: 'green',
    requiresConfirmation: false,
    projectedFatigue,
    message: '疲勞風險安全。'
  }
}

function shouldRequestFatigueConfirmation(fatigueRisk, confirmFatigueRisk) {
  return fatigueRisk.requiresConfirmation && !confirmFatigueRisk
}

function fatigueConfirmationResponse(fatigueRisk) {
  return {
    applied: false,
    code: 'FATIGUE_CONFIRMATION_REQUIRED',
    fatigueRisk
  }
}

module.exports = {
  assertEnoughBalance,
  assertIntegerAmount,
  assertPositiveIntegerAmount,
  assertNotHospitalized,
  assertPositiveAmount,
  assertNoPendingSettlement, 
  buildFatigueRisk,
  calculateProjectedFatigue,
  calculateRawPower,
  calculateActualPower,
  fatigueConfirmationResponse,
  getPlayerOrThrow,
  getShopOrThrow,
  shouldRequestFatigueConfirmation
}
