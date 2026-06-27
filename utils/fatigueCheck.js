const { ButtonInteraction, ComponentType, MessageFlags, ButtonStyle, ContainerBuilder, ButtonBuilder } = require("discord.js");
const { getErrorContainer } = require("./getErrorContainer");
const { GAME_CONSTANTS } = require("../game/constants");

/**
 * 確認使用者是否有過勞意願
 * @param {ButtonInteraction} interaction 
 * @param {"critical" | "warning" | "safe"} fatigueLevel 
 * @param {string} action
 * @param {string} actionShort
 * @returns {boolean} 使用者是否同意過勞
 */
async function fatigueCheck(interaction, fatigueLevel, action, actionShort) {
  if (fatigueLevel === "safe") return true;

  const isCritical = fatigueLevel === "critical";

  const color = isCritical ? 0xff3333 : 0xffaaaa;
  const warningMessage = isCritical ?
    `如果你${action}，你明天的疲勞值會超過 ${GAME_CONSTANTS.fatigue.criticalThreshold}，過勞後你會面臨嚴厲懲罰，建議你今天放過自己休息一天` :
    `如果你${action}，你明天的疲勞值會超過 ${GAME_CONSTANTS.fatigue.warningThreshold}，如果疲勞值超過 ${GAME_CONSTANTS.fatigue.criticalThreshold} 你將會過勞，過勞後你會面臨嚴厲懲罰，建議你今天放過自己休息一天`;
  const confirmLabel = isCritical ? `${actionShort}並過勞` : `仍要${actionShort}`;
  const confirmStyle = isCritical ? ButtonStyle.Danger : ButtonStyle.Primary;

  const confirmation = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 過勞警告\n${warningMessage}`)
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        new ButtonBuilder().setCustomId("fatigue_confirm").setLabel(confirmLabel).setStyle(confirmStyle),
        new ButtonBuilder().setCustomId("fatigue_dismiss").setLabel("放過自己").setStyle(ButtonStyle.Secondary),
      )
    );

  const message = await interaction.editReply({
    components: [confirmation],
    flags: MessageFlags.IsComponentsV2
  });

  const response = await message.awaitMessageComponent({
    filter: async int => {
      await int.deferUpdate();
      return int.user.id === interaction.user.id && int.customId.startsWith("fatigue");
    },
    time: 67_000,
    componentType: ComponentType.Button
  }).catch(() => {});

  if (!response) {
    await message.edit({ components: [getErrorContainer("表單因為閒置過久而關閉")] });
    return false;
  }

  if (!response.customId.endsWith("confirm")) {
    const checkinDismissed = new ContainerBuilder()
      .setAccentColor(0xffaaaa)
      .addTextDisplayComponents(textDisplay => 
        textDisplay.setContent(`## 已取消${actionShort}\n謝謝你放過你疲憊的身體`)
      );
    await response.editReply({ components: [checkinDismissed] });
    return false;
  }

  return true;
}

module.exports = { fatigueCheck };