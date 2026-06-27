const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants");
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions')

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
    const checkedIn = gm.isPlayerCheckedInToday(player);
    if (checkedIn) {
      return await interaction.editReply({
        components: [getErrorContainer(`${user.username} 今天已經簽到，請使用 ${commandMentions.dashboard} 來開始今天的工作！`)],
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
      if (checkInResponse.code === "FATIGUE_CONFIRMATION_REQUIRED") {
        const message = await interaction.editReply({
          components: [getConfirmation(checkInResponse.fatigueRisk.level)],
          flags: MessageFlags.IsComponentsV2
        });

        const response = await message.awaitMessageComponent({
          filter: async int => {
            await int.deferUpdate();
            return int.user.id === player.id && int.customId.startsWith("checkin")
          },
          time: 67_000,
          componentType: ComponentType.Button
        }).catch(() => {});

        if (!response) {
          return message.edit({ components: [getErrorContainer("表單因為閒置過久而關閉")] })
        }

        if (!response.customId.endsWith("fatigue-confirm")) {
          return response.update({ components: [checkinDismissed] });
        }

        interaction = response;
        apiCheckInResponse = await gm.controller.checkIn({ playerId: player.id, confirmFatigueRisk: true });
        if (!apiCheckInResponse.ok) {
          return await interaction.editReply({
            components: [getErrorContainer(apiCheckInResponse.error.message)],
            flags: MessageFlags.IsComponentsV2
          });
        }

        checkInResponse = apiCheckInResponse.data;
        if (!checkInResponse.applied) {
          return interaction.editReply({ 
            components: [getErrorContainer(`無法簽到，錯誤代碼：${checkInResponse.code}`)],
            flags: MessageFlags.IsComponentsV2
          });
        }
      } else {
        return interaction.editReply({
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

function getConfirmation(fatigueLevel) {
  const isCritical = fatigueLevel === "critical";

  const color = isCritical ? 0xff3333 : 0xffaaaa;
  const warningMessage = isCritical ?
    `如果你今天簽到排班，你明天的疲勞值將會超過 ${GAME_CONSTANTS.fatigue.criticalThreshold}，過勞後你將會面臨嚴厲懲罰，建議你今天放過自己休息一天` :
    `如果你今天簽到排班，你明天的疲勞值將會超過 ${GAME_CONSTANTS.fatigue.warningThreshold}，如果疲勞值超過 ${GAME_CONSTANTS.fatigue.criticalThreshold} 你將會過勞，過勞後你將會面臨嚴厲懲罰，建議你今天放過自己休息一天`;
  const confirmLabel = isCritical ? "簽到並過勞" : "仍要簽到";
  const confirmStyle = isCritical ? ButtonStyle.Danger : ButtonStyle.Primary;


  return new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 過勞警告\n${warningMessage}`)
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        new ButtonBuilder().setCustomId("checkin_fatigue-confirm").setLabel(confirmLabel).setStyle(confirmStyle),
        new ButtonBuilder().setCustomId("checkin_fatigue-dismiss").setLabel("放過自己").setStyle(ButtonStyle.Secondary),
      )
    );
}

function getSuccess(fatigueLevel) {
  const text = 
    fatigueLevel === "safe" ? "你開始了美好的一天" :
    fatigueLevel === "warning" ? "你開始了疲憊的一天" :
    "你開始了過勞的一天";

  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 簽到成功\n${text}`)
    );
}

const checkinDismissed = new ContainerBuilder()
  .setAccentColor(0xffaaaa)
  .addTextDisplayComponents(textDisplay => 
    textDisplay.setContent(`## 已取消簽到\n謝謝你放過你疲憊的身體`)
  );
