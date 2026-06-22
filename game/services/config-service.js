const { GAME_CONSTANTS } = require('../constants')
const { ValidationError } = require('../errors')

class ConfigService {
  constructor(db) {
    this.db = db
  }

  async getConfig() {
    return this.db.systemConfig.upsert({
      where: { id: GAME_CONSTANTS.configDefaults.id },
      create: GAME_CONSTANTS.configDefaults,
      update: {}
    })
  }

  async updateConfig(input = {}) {
    const data = {}

    if (input.k !== undefined) {
      validatePositiveNumber(input.k, 'k')
      data.k = input.k
    }

    if (input.alpha !== undefined) {
      validatePositiveNumber(input.alpha, 'alpha')
      data.alpha = input.alpha
    }

    if (input.beta !== undefined) {
      validatePositiveNumber(input.beta, 'beta')
      data.beta = input.beta
    }

    if (input.cTotal !== undefined) {
      validatePositiveNumber(input.cTotal, 'cTotal')
      data.cTotal = input.cTotal
    }

    if (input.transferBanned !== undefined) {
      if (typeof input.transferBanned !== 'boolean') {
        throw new ValidationError('transferBanned 必須是 boolean。', {
          transferBanned: input.transferBanned
        })
      }

      data.transferBanned = input.transferBanned
    }

    await this.getConfig()

    return this.db.systemConfig.update({
      where: { id: GAME_CONSTANTS.configDefaults.id },
      data
    })
  }

  async setTransferBanned(transferBanned) {
    return this.updateConfig({ transferBanned })
  }

  async resetConfig() {
    const { id, ...configDefaults } = GAME_CONSTANTS.configDefaults

    return this.db.systemConfig.upsert({
      where: { id },
      create: GAME_CONSTANTS.configDefaults,
      update: configDefaults
    })
  }
}

function validatePositiveNumber(value, field) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${field} 必須是正數。`, { [field]: value })
  }
}

module.exports = { ConfigService }
