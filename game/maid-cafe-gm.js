const { listQuests } = require('./catalog/quests')
const { ConfigService } = require('./services/config-service')
const { PlayerService } = require('./services/player-service')
const { SettlementService } = require('./services/settlement-service')
const { ShopService } = require('./services/shop-service')
const { StoreService } = require('./services/store-service')
const { GameApiError } = require('./errors')

class MaidCafeGM {
  constructor(db, options = {}) {
    this.db = db
    this.random = options.random ?? Math.random

    this.config = new ConfigService(db)
    this.shops = new ShopService(db, { configService: this.config })
    this.players = new PlayerService(db, {
      configService: this.config,
      random: this.random
    })
    this.store = new StoreService(db)
    this.settlement = new SettlementService(db, {
      configService: this.config,
      random: this.random
    })
  }

  initializeGame() {
    return this.shops.initializeGame()
  }

  getConfig() {
    return this.config.getConfig()
  }

  resetConfig(input) {
    return this.config.resetConfig(input)
  }

  updateConfig(input) {
    return this.config.updateConfig(input)
  }

  setTransferBanned(transferBanned) {
    return this.config.setTransferBanned(transferBanned)
  }

  registerPlayer(input) {
    return this.players.registerPlayer(input)
  }

  getPlayer(playerId) {
    return this.players.getPlayer(playerId)
  }

  listPlayers() {
    return this.players.listPlayers()
  }
  
  setPlayerBalance(input) {
    return this.players.setBalance(input);
  }
  
  addPlayerBalance(input) {
    return this.players.addBalance(input);
  }

  getDailyState(playerId, options) {
    return this.players.getDailyState(playerId, options)
  }

  checkIn(input) {
    return this.players.checkIn(input)
  }

  isPlayerCheckedIn(player, option = {}) {
    return this.players.isCheckedIn(player)
  }

  progressQuest(input) {
    return this.players.progressQuest(input)
  }

  claimQuest(input) {
    return this.players.claimQuest(input)
  }

  completeQuest(input) {
    return this.players.completeQuest(input)
  }

  transferShop(input) {
    return this.players.transferShop(input)
  }

  listShops() {
    return this.shops.listShops()
  }

  getShop(shopId, options) {
    return this.shops.getShop(shopId, options)
  }

  contributeRewardPool(input) {
    return this.shops.contributeRewardPool(input)
  }

  contributeSpecialSkill(input) {
    return this.shops.contributeSpecialSkill(input)
  }

  getRosterOnDate(input) {
    return this.shops.getRosterOnDate(input)
  }

  listItems() {
    return this.store.listItems()
  }

  purchaseItem(input) {
    return this.store.purchaseItem(input)
  }

  listQuests() {
    return listQuests()
  }

  settleDay(input) {
    return this.settlement.settleDay(input)
  }

  getSnapshots(dateKey) {
    return this.settlement.getSnapshots(dateKey)
  }

  get controller() {
    if (!this._controllerProxy) {
      this._controllerProxy = new Proxy(this, {
        get(target, prop, receiver) {

          const original = Reflect.get(target, prop, receiver)

          if (typeof original === 'function') {
            return async (...args) => {
              try {
                const result = await Reflect.apply(original, target, args)
                return { ok: true, data: result }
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
                    details: { name: error.name }
                  }
                }
              }
            }
          }
          return original
        }
      });
    }
    return this._controllerProxy
  }
}

module.exports = { MaidCafeGM }
