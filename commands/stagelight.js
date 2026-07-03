const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, CommandInteraction, SectionBuilder, SeparatorSpacingSize, ActionRowBuilder } = require("discord.js")
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getQuest } = require("../game/catalog/quests");
const { autoSpacing } = require("../utils/spacing");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'stagelight',
  description: '幫忙店長修理燈泡',
  /**
   * 
   * @param {CommandInteraction} interaction 
   * @returns 
   */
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
    const apiDailyState = await interaction.client.gm.controller.getDailyState(player.id)

    if (!apiDailyState.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`抓取玩家資料失敗，錯誤代碼：${apiDailyState.error.message}`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const playerWin = await startGame(interaction);

    if (!playerWin) {
      return interaction.editReply({
        components: [getErrorContainer("你的動作太慢了，下次先準備好再來挑戰吧")],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const apiCompleteQuestResponse = await gm.controller.completeQuest({ playerId: player.id, questId: "stage_light" });
    if (!apiCompleteQuestResponse.ok) {
      return await interaction.editReply({
        components: [getSuccessContainer(`雖然${apiCompleteQuestResponse.error.message}，店長還是由衷感謝你無私的貢獻`)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
    }

    return interaction.editReply({
      components: [getSuccessContainer(`恭喜你點亮了所有的舞台燈，快使用 ${commandMentions.quest} 查看你的任務進度`)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

/**
 * @param {CommandInteraction} interaction 
 */
async function startGame(interaction) {
  const board = initializeBoard();
  const message = await interaction.editReply({ 
    components: [getBoardContainer(board)],
    flags: MessageFlags.IsComponentsV2
  });

  while (!isCompleted(board)) {
    const response = await message.awaitMessageComponent({
      filter: async int => {
        if (!int.customId.startsWith("stagelight")) return false;
        if (int.user.id !== interaction.user.id) return false;
        await int.deferUpdate();
        return true;
      },
      time: 67_000,
      componentType: ComponentType.Button
    }).then(async pressedButton => {
      const i = parseInt(pressedButton.customId["stagelight_".length]);
      const j = parseInt(pressedButton.customId["stagelight_x_".length]);

      flip(board, i, j);
      await pressedButton.editReply({
        components: [getBoardContainer(board)],
        flags: MessageFlags.IsComponentsV2
      });
      return true;
    }).catch(() => {});

    if (!response) return false;
  }

  return true;
}

function initializeBoard() {
  const board = Array.from({ length: 5 }, () => [true, true, true, true, true]);
  do {
    // for (let k = 0; k < 25; k++) {
    //   const i = ~~(Math.random() * 5);
    //   const j = ~~(Math.random() * 5);
    //   flip(board, i, j);
    // }
    flip(board, 0, 0);
  } while (isCompleted(board));
  return board;
}

function flip(board, i, j) {
  const indices = [[i-1, j], [i, j-1], [i, j], [i, j+1], [i+1, j]];
  for (const [r, c] of indices) {
    if (board[r]?.[c] != null) {
      board[r][c] = !board[r][c];
    }
  }
}

function isCompleted(board) {
  return board.every(row => row.every(cell => cell));
}

function getBoardContainer(board) {
  const boardButtons = board.map((row, i) => {
    return new ActionRowBuilder().addComponents(row.map((cell, j) => {
      return new ButtonBuilder()
        .setStyle(cell ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setLabel("\u200b").setCustomId(`stagelight_${i}_${j}`)
    }));
  });

  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 點亮舞台`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent("有些舞台上的燈不小心被客人關掉了，店長需要你幫忙把燈全部打開"))
    .addActionRowComponents(boardButtons);
}

function getSuccessContainer(content) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 點亮舞台`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
}