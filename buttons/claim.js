const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants");
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");

module.exports = {
  name: 'claim',
  description: '領取任務獎勵',
  /**
   * @param {ButtonInteraction} interaction 
   * @returns 
   */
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

    const [playerId, ...rest] = args;
    const questId = rest.join("_");
    if (playerId !== interaction.user.id) {
      return await interaction.editReply({
        components: [getErrorContainer(`這不是你的任務清單，請使用 ${commandMentions.quest} 查看你的任務`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const player = apiPlayer.data;
    const checkedIn = await gm.isPlayerCheckedIn(player);
    if (!checkedIn) {
      return await interaction.editReply({
        components: [getErrorContainer(`你今天尚未簽到，請使用 ${commandMentions.checkin} 來簽到！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    let apiClaimQuestResponse = await gm.controller.claimQuest({ playerId, questId, confirmFatigueRisk: false });
    if (!apiClaimQuestResponse.ok) {
      return await interaction.editReply({
        components: [getErrorContainer(apiClaimQuestResponse.error.message)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
    }

    let claimQuestResponse = apiClaimQuestResponse.data;
    if (!claimQuestResponse.applied) {
      const fatigueConfirm = await fatigueCheck(interaction, claimQuestResponse.fatigueRisk.level, "領取這份任務的獎勵", "領取");
      if (!fatigueConfirm) return;

      apiClaimQuestResponse = await gm.controller.claimQuest({ playerId, questId, confirmFatigueRisk: true });
      if (!apiClaimQuestResponse.ok) {
        return await interaction.editReply({
          components: [getErrorContainer(apiClaimQuestResponse.error.message)],
          flags: MessageFlags.IsComponentsV2
        });
      }

      claimQuestResponse = apiClaimQuestResponse.data;
      if (!claimQuestResponse.applied) {
        return await interaction.editReply({ 
          components: [getErrorContainer(`無法領取獎勵，錯誤代碼：${claimQuestResponse.code}`)],
          flags: MessageFlags.IsComponentsV2
        });
      }
    }

    return interaction.editReply({ 
      components: [getSuccess(claimQuestResponse.fatigueRisk.level)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

function getSuccess(fatigueLevel) {
  const text = 
    fatigueLevel === "safe" ? "你成功領取了這份獎勵" :
    fatigueLevel === "warning" ? "你成功領取了這份獎勵，但你覺得有點疲憊" :
    "你成功領取了這份獎勵，但代價又是什麼呢⋯⋯";

  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 領取成功\n${text}`)
    );
}
