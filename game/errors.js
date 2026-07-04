class GameApiError extends Error {
  constructor(message, code, details = {}) {
    super(message)
    this.name = this.constructor.name
    this.code = code
    this.details = details
  }
}

class PlayerHospitalizedError extends GameApiError {
  constructor(player, now) {
    super('你目前正在醫院休養中，在醫院休養的這幾天建議你好好思考你對自己做了什麼好事，以及這麼拚命的意義', 'PLAYER_HOSPITALIZED', {
      playerId: player.id,
      hospitalizedUntil: player.hospitalizedUntil,
      now
    })
  }
}

class NotFoundError extends GameApiError {
  constructor(resource, details = {}) {
    super(`${resource} 不存在。`, 'NOT_FOUND', details)
  }
}

class ValidationError extends GameApiError {
  constructor(message, details = {}) {
    super(message, 'VALIDATION_ERROR', details)
  }
}

class InsufficientFundsError extends GameApiError {
  constructor(required, balance) {
    super('HZC 餘額不足。', 'INSUFFICIENT_FUNDS', { required, balance })
  }
}

class AlreadySettledError extends GameApiError {
  constructor(dateKey) {
    super('指定日期已經結算過。', 'ALREADY_SETTLED', { dateKey })
  }
}

module.exports = {
  AlreadySettledError,
  GameApiError,
  InsufficientFundsError,
  NotFoundError,
  PlayerHospitalizedError,
  ValidationError
}
