const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants");
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");

module.exports = {
  name: 'checkin',
  description: '簽到排班',
  async execute(interaction) {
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

    const player = apiPlayer.data;
    const checkedIn = await gm.isPlayerCheckedIn(player);
    if (checkedIn) {
      return await interaction.editReply({
        components: [getErrorContainer(`你今天已經簽到，請使用 ${commandMentions.dashboard} 來開始今天的工作！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    let apiCheckInResponse = await gm.controller.checkIn({ playerId: player.id, confirmFatigueRisk: false });
    if (!apiCheckInResponse.ok) {
      return await interaction.editReply({
        components: [getErrorContainer(apiCheckInResponse.error.message)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    let checkInResponse = apiCheckInResponse.data;
    if (!checkInResponse.applied) {
      const fatigueConfirm = await fatigueCheck(interaction, checkInResponse.fatigueRisk.level, "今天簽到排班", "簽到");
      if (!fatigueConfirm) return;

      apiCheckInResponse = await gm.controller.checkIn({ playerId: player.id, confirmFatigueRisk: true });
      if (!apiCheckInResponse.ok) {
        return await interaction.editReply({
          components: [getErrorContainer(apiCheckInResponse.error.message)],
          flags: MessageFlags.IsComponentsV2
        });
      }

      checkInResponse = apiCheckInResponse.data;
      if (!checkInResponse.applied) {
        return await interaction.editReply({ 
          components: [getErrorContainer(`無法簽到，錯誤代碼：${checkInResponse.code}`)],
          flags: MessageFlags.IsComponentsV2
        });
      }
    }

    return interaction.editReply({ 
      components: [getSuccess(checkInResponse.fatigueRisk.level)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

function getSuccess(fatigueLevel) {
  const title = 
    fatigueLevel === "safe" ? "你開始了美好的一天" :
    fatigueLevel === "warning" ? "你開始了疲憊的一天" :
    "你開始了過勞的一天⋯⋯";

  const description= 
    fatigueLevel === "safe" ? "店長已經把今天的交辦事項發派給你囉！今天也要用最燦爛的笑容迎接主人與大小姐們！" :
    fatigueLevel === "warning" ? "店長已經把交辦事項準備好了。雖然身體有些沉重，但打起精神吧，主人與大小姐們看到你一定會很開心的！" :
    "店長已經把交辦事項發派給你。你的眼皮無比沉重，連勉強維持微笑都顯得力不從心，今天的狀態似乎有些不對勁......";

  const accentColor = 
    fatigueLevel === "safe" ? 0xaaffaa :
    fatigueLevel === "warning" ? 0xffa500 :
    0xff3333;

  return new ContainerBuilder()
    .setAccentColor(accentColor)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## ${title}\n${description}`)
    );
}
