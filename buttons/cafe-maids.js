const { ContainerBuilder, ButtonBuilder, ButtonStyle, SeparatorSpacingSize, MessageFlags, ButtonInteraction } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require('../game/constants')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { commandMentions } = require('../utils/commandMentions')
const { calculateRawPower, calculateActualPower } = require('../game/services/helpers')
const { getTaipeiDateKey } = require('../game/time')
const { makeProgressBar } = require("../utils/makeProgressBar")
const { postSpacing } = require('../utils/spacing')

module.exports = {
  name: 'cafe-maids',
  description: '查看一間咖啡廳的女僕列表',
  /**
   * @param {ButtonInteraction} interaction 
   */
  async execute(interaction, args) {
    if (!interaction.deferred) await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    const cafeId = parseInt(args[0]);
    console.log(cafeId);

    const currentDateKey = getTaipeiDateKey()
    const apiCafe = await interaction.client.gm.controller.getShop(cafeId, {
      include: {
        players: {
          include: {
            dailyStates: {
              where: { dateKey: currentDateKey }
            }
          }
        }
      }
    })
    if (!apiCafe.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`找不到編號為 ${cafeId} 的店家`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const cleanPlayers = apiCafe.data.players.map(player => {
      let actualPower = 0;
      if (player.dailyStates?.[0]?.checkedIn) {
        const rawPower = calculateRawPower(player.dailyStates[0]);
        const fatigueFactor = player.dailyStates[0].ignoresFatigue
          ? 1 : Math.max(0, 1 - player.fatigue / 100);
        actualPower = calculateActualPower(rawPower, fatigueFactor);
      }

      return {
        id: player.id,
        hzcBalance: player.hzcBalance,
        checkedIn: !!player.dailyStates?.[0]?.checkedIn,
        power: actualPower
      };
    });

    cleanPlayers.sort((a, b) => {
      if (a.checkedIn !== b.checkedIn) return b.checkedIn - a.checkedIn;
      if (a.power !== b.power) return b.power - a.power;
      return b.hzcBalance - a.hzcBalance;
    });

    const content = cleanPlayers.map(({ id, hzcBalance, checkedIn, power }, i) => {
      const checkedInText = checkedIn ? "🟢 已簽到" : "⚪ 未簽到";
      return `${i}. ${checkedInText}｜<@${id}>｜${power} 人力值｜${hzcBalance} HZC`;
    }).join("\n");

    const maidListContainer = new ContainerBuilder()
      .setAccentColor(0xffb6c1)
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`## ${postSpacing(apiCafe.data.name)}的女僕清單`)
      )
      .addTextDisplayComponents(textDisplay => 
        textDisplay.setContent(content || '目前該店沒有女僕')
      );

    interaction.editReply({
      components: [maidListContainer],
      flags: MessageFlags.IsComponentsV2
    });
  }
}
