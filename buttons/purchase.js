const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, SectionBuilder } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants");
const { SHOP_ITEMS, ITEM_CATEGORIES } = require("../game/catalog/items");
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getEffectText } = require("../utils/getEffectText");

module.exports = {
  name: 'purchase',
  description: '購買商品',
  async execute(interaction, args) {
    if (!interaction.deferred) {
      await interaction.deferReply();
    }

    const { client: { gm }, user } = interaction;

    const apiPlayer = await gm.controller.getPlayer(user.id);
    if (!apiPlayer.ok) {
      return await interaction.editReply({
        components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const itemId = args.join("_");
    let apiPurchaseResult = await gm.controller.purchaseItem({ playerId: user.id, itemId });
    if (!apiPurchaseResult.ok) {
      return await interaction.editReply({
        components: [getErrorContainer(apiPurchaseResult.error.message)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    let purchaseResult = apiPurchaseResult.data;
    if (!purchaseResult.applied) {
      const fatigueConfirm = await fatigueCheck(interaction, purchaseResult.fatigueRisk.level, "購買此項商品", "購買");
      if (!fatigueConfirm) return;

      apiPurchaseResult = await gm.controller.purchaseItem({ playerId: user.id, itemId, confirmFatigueRisk: true });
      if (!apiPurchaseResult.ok) {
        return await interaction.editReply({
          components: [getErrorContainer(apiPurchaseResult.error.message)],
          flags: MessageFlags.IsComponentsV2
        });
      }

      purchaseResult = apiPurchaseResult.data;
      if (!purchaseResult.applied) {
        return await interaction.editReply({ 
          components: [getErrorContainer(`無法購買，錯誤代碼：${purchaseResult.code}`)],
          flags: MessageFlags.IsComponentsV2
        });
      }
    }
    
    return interaction.editReply({ 
      components: [getSuccess(itemId)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

const items = Object.values(SHOP_ITEMS);
const energyDrinks = items.filter(item => item.category == ITEM_CATEGORIES.energyDrink);
const permanents = items.filter(item => item.category == ITEM_CATEGORIES.permanent);
const relaxations = items.filter(item => item.category == ITEM_CATEGORIES.relaxation);


function getSuccess(itemId) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 購買成功\n你獲得了以下效果\n${getEffectText(SHOP_ITEMS[itemId].effects)}`)
    );
}
