const { GameApiError } = require('../errors')

class GameController {
  constructor(gm) {
    this.gm = gm
  }

  initializeGame() {
    return this.respond(() => this.gm.initializeGame())
  }

  getConfig() {
    return this.respond(() => this.gm.getConfig())
  }

  updateConfig(payload) {
    return this.respond(() => this.gm.updateConfig(payload))
  }

  setTransferBanned(payload = {}) {
    return this.respond(() => this.gm.setTransferBanned(payload.transferBanned))
  }

  registerPlayer(payload) {
    return this.respond(() => this.gm.registerPlayer(payload))
  }

  getPlayer(payload) {
    return this.respond(() => this.gm.getPlayer(payload.playerId))
  }

  listPlayers() {
    return this.respond(() => this.gm.listPlayers())
  }

  getDailyStatus(payload) {
    return this.respond(() => this.gm.getDailyStatus(payload.playerId, payload))
  }

  checkIn(payload) {
    return this.respond(() => this.gm.checkIn(payload))
  }

  completeQuest(payload) {
    return this.respond(() => this.gm.completeQuest(payload))
  }

  transferShop(payload) {
    return this.respond(() => this.gm.transferShop(payload))
  }

  listShops() {
    return this.respond(() => this.gm.listShops())
  }

  getShop(payload) {
    return this.respond(() => this.gm.getShop(payload.shopId))
  }

  contributeRewardPool(payload) {
    return this.respond(() => this.gm.contributeRewardPool(payload))
  }

  contributeSpecialSkill(payload) {
    return this.respond(() => this.gm.contributeSpecialSkill(payload))
  }

  getRosterOnDate(payload) {
    return this.respond(() => this.gm.getRosterOnDate(payload))
  }

  listItems() {
    return this.respond(() => this.gm.listItems())
  }

  purchaseItem(payload) {
    return this.respond(() => this.gm.purchaseItem(payload))
  }

  listQuests() {
    return this.respond(() => this.gm.listQuests())
  }

  settleDay(payload = {}) {
    return this.respond(() => this.gm.settleDay(payload))
  }

  getSnapshots(payload) {
    return this.respond(() => this.gm.getSnapshots(payload.dateKey))
  }

  async respond(handler) {
    try {
      return {
        ok: true,
        data: await handler()
      }
    } catch (error) {
      if (error instanceof GameApiError) {
        return {
          ok: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.details
          }
        }
      }

      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message,
          details: {
            name: error.name
          }
        }
      }
    }
  }
}

module.exports = { GameController }
