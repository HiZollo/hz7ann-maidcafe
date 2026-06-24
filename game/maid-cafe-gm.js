const { listQuests } = require('./catalog/quests')
const { ConfigService } = require('./services/config-service')
const { PlayerService } = require('./services/player-service')
const { SettlementService } = require('./services/settlement-service')
const { ShopService } = require('./services/shop-service')
const { StoreService } = require('./services/store-service')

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

  getDailyStatus(playerId, options) {
    return this.players.getDailyStatus(playerId, options)
  }

  checkIn(input) {
    return this.players.checkIn(input)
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

  getShop(shopId) {
    return this.shops.getShop(shopId)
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
}

module.exports = { MaidCafeGM }
