const { GameController } = require('../controllers/game-controller')
const { MaidCafeGM } = require('../maid-cafe-gm')

function createGameRoutes(db, options = {}) {
  const gm = options.gm ?? new MaidCafeGM(db, options)
  const controller = options.controller ?? new GameController(gm)

  return {
    'gm.initialize': payload => controller.initializeGame(payload),
    'gm.config.get': payload => controller.getConfig(payload),
    'gm.config.update': payload => controller.updateConfig(payload),
    'gm.transfer-ban.set': payload => controller.setTransferBanned(payload),
    'gm.settle': payload => controller.settleDay(payload),
    'gm.snapshots.get': payload => controller.getSnapshots(payload),

    'player.register': payload => controller.registerPlayer(payload),
    'player.get': payload => controller.getPlayer(payload),
    'player.list': payload => controller.listPlayers(payload),
    'player.daily-status': payload => controller.getDailyStatus(payload),
    'player.check-in': payload => controller.checkIn(payload),
    'player.quest.complete': payload => controller.completeQuest(payload),
    'player.transfer': payload => controller.transferShop(payload),

    'shop.list': payload => controller.listShops(payload),
    'shop.get': payload => controller.getShop(payload),
    'shop.reward-pool.contribute': payload => controller.contributeRewardPool(payload),
    'shop.special-skill.contribute': payload => controller.contributeSpecialSkill(payload),

    'store.items.list': payload => controller.listItems(payload),
    'store.item.purchase': payload => controller.purchaseItem(payload),

    'quest.list': payload => controller.listQuests(payload)
  }
}

module.exports = { createGameRoutes }
