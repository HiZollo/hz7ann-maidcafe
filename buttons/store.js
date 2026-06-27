const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, SectionBuilder, SeparatorSpacingSize } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants");
const { SHOP_ITEMS, ITEM_CATEGORIES } = require("../game/catalog/items");
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getEffectText } = require("../utils/getEffectText");

module.exports = {
  name: 'store',
  description: '商店街',
  async execute(interaction) {
    if (!interaction.deferred) {
      await interaction.deferReply();
    }

    const { client: { gm }, user } = interaction;

    const apiTodayState = await gm.controller.getDailyState(user.id);
    if (!apiTodayState.ok) {
      return await interaction.editReply({
        components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const todayState = apiTodayState.data.dailyState;
    await interaction.editReply({
      components: [getItemList(todayState && todayState.energyDrinkUsed, todayState && todayState.relaxationUsed)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

const items = Object.values(SHOP_ITEMS);
const energyDrinks = items.filter(item => item.category == ITEM_CATEGORIES.energyDrink);
const permanents = items.filter(item => item.category == ITEM_CATEGORIES.permanent);
const relaxations = items.filter(item => item.category == ITEM_CATEGORIES.relaxation);

function getItemList(energyDrinkUsed, relaxationUsed) {
  const energyDrinkTitle = energyDrinkUsed ? "⚡ 能量飲料（今日已購買）" : "⚡ 能量飲料";
  const relaxationTitle = relaxationUsed ? "🥂 休閒活動（今日已購買）" : "🥂 休閒活動";

  const energyDrinkComponents = energyDrinkUsed ? [] :
    energyDrinks.map(item => new SectionBuilder()
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(`${item.name}：${item.description}`))
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(getEffectText(item.effects)))
      .setButtonAccessory(button =>
        button.setCustomId(`game_purchase_${item.id}`).setLabel(`${item.price}`).setStyle(ButtonStyle.Primary).setEmoji({ name: "🪙" })
      )
    );

  const permanentComponents = permanents.map(item => new SectionBuilder()
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(`${item.name}：${item.description}`))
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(getEffectText(item.effects)))
      .setButtonAccessory(button =>
        button.setCustomId(`game_purchase_${item.id}`).setLabel(`${item.price}`).setStyle(ButtonStyle.Primary).setEmoji({ name: "🪙" })
      )
    );
  
  const relaxationComponents = relaxationUsed ? [] : relaxations.map(item => new SectionBuilder()
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(`${item.name}：${item.description}`))
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(getEffectText(item.effects)))
      .setButtonAccessory(button =>
        button.setCustomId(`game_purchase_${item.id}`).setLabel(`${item.price}`).setStyle(ButtonStyle.Primary).setEmoji({ name: "🪙" })
      )
    );

  return new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent("## 商店街"))
    
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`### ${energyDrinkTitle}`))
    .addSectionComponents(...energyDrinkComponents)
    
    .addSeparatorComponents(separator => separator.setDivider(true))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent("### ✨ 永久加成"))
    .addSectionComponents(...permanentComponents)
    
    .addSeparatorComponents(separator => separator.setDivider(true))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`### ${relaxationTitle}`))
    .addSectionComponents(...relaxationComponents)
}
