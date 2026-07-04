const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, CommandInteraction, SectionBuilder, SeparatorSpacingSize, ActionRowBuilder } = require("discord.js")
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getQuest } = require("../game/catalog/quests");
const { autoSpacing } = require("../utils/spacing");
const { shuffle } = require("../utils/shuffle");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'perform',
  description: '向客人展示一場舞蹈表演',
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

    const gameResult = await startGame(interaction);

    if (gameResult === "TIME") {
      return interaction.followUp({
        components: [getErrorContainer("你的動作太慢了，下次先準備好再來挑戰吧")],
        flags: MessageFlags.IsComponentsV2
      });
    }
    if (gameResult === "ORDER") {
      return interaction.followUp({
        components: [getErrorContainer("你的順序出錯了，請多練習幾次，再接再厲！")],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const apiCompleteQuestResponse = await gm.controller.completeQuest({ playerId: player.id, questId: "perform" });
    if (!apiCompleteQuestResponse.ok) {
      return await interaction.editReply({
        components: [getGameContainer(`雖然${apiCompleteQuestResponse.error.message}，店長還是由衷感謝你無私的貢獻`)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
    }

    return interaction.editReply({
      components: [getGameContainer(`恭喜你完成了這場精彩的表演，快使用 ${commandMentions.quest} 查看你的任務進度`)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

/**
 * @param {CommandInteraction} interaction 
 */
async function startGame(interaction) {
  const round1Result = await startRound({ interaction, round: 1, length: 5, timeS: 11, mode: "COLOR" });
  if (round1Result !== "SUCCESS") return round1Result;

  const round2Result = await startRound({ interaction, round: 2, length: 6, timeS: 10, mode: "COLOR" , reShuffle: true });
  if (round2Result !== "SUCCESS") return round2Result;

  const round3Result = await startRound({ interaction, round: 3, length: 7, timeS:  9, mode: "TEXT"  , reShuffle: true });
  if (round3Result !== "SUCCESS") return round3Result;

  const round4Result = await startRound({ interaction, round: 4, length: 8, timeS:  8, mode: "TEXT"  , reShuffle: true });
  if (round4Result !== "SUCCESS") return round4Result;

  const round5Result = await startRound({ interaction, round: 5, length: 9, timeS:  7, mode: "RANDOM", reShuffle: true });
  return round5Result;
}

async function startRound({ interaction, round, length, timeS, mode, reShuffle }) {
  const sequence = randomSequence(length);
  const expireTimestamp = ~~(Date.now() / 1000) + timeS;
  let actualMode = mode === "RANDOM" ? (Math.random() > 0.5 ? "COLOR" : "TEXT") : mode;

  const styles = [ButtonStyle.Primary, ButtonStyle.Secondary, ButtonStyle.Success, ButtonStyle.Danger];
  const labels = mode !== "COLOR" ? shuffle(["藍", "灰", "綠", "紅"]) : [];
  function getButtons() {
    return styles.map((style, i) => getButton(style, labels[i]));
  }

  const content = `## 第 ${round}/5 輪\n請依序點擊指定__**${actualMode === "COLOR" ? "顏色" : "文字"}**__的按鈕：${sequence.join("")}\n剩餘時間：<t:${expireTimestamp}:R>`;
  const message = await interaction.editReply({
    components: [getGameContainer(content).addActionRowComponents(actionRow => actionRow.addComponents(getButtons()))],
    flags: MessageFlags.IsComponentsV2
  });

  for (let i = 0; i < length; i++) {
    const response = await message.awaitMessageComponent({
      filter: async int => {
        if (int.user.id !== interaction.user.id) return false;
        return await int.deferUpdate();
      },
      time: timeS * 1000,
      componentType: ComponentType.Button
    }).then(int => [int.customId["perform_".length], int.customId["perform_x_".length]]).catch(() => {});

    if (!response) return "TIME";
    if (actualMode === "COLOR" && response[0] !== sequence[i]) return "ORDER";
    if (actualMode === "TEXT"  && response[1] !== sequence[i]) return "ORDER";

    if (mode === "RANDOM") {
      actualMode = Math.random() > 0.5 ? "COLOR" : "TEXT";
    }
    if (reShuffle) {
      shuffle(styles);
      shuffle(labels);
    }

    const expireTimestamp = ~~(Date.now() / 1000) + timeS;
    const content = `## 第 ${round}/5 輪\n請依序點擊指定__**${actualMode === "COLOR" ? "顏色" : "文字"}**__的按鈕：${sequence.join("")}\n剩餘時間：<t:${expireTimestamp}:R>`;
    await message.edit({
      components: [getGameContainer(content).addActionRowComponents(actionRow => actionRow.addComponents(getButtons()))],
      flags: MessageFlags.IsComponentsV2
    });
  }

  return "SUCCESS";
}

const styleToText = {
  [ButtonStyle.Primary]: "藍",
  [ButtonStyle.Secondary]: "灰",
  [ButtonStyle.Success]: "綠",
  [ButtonStyle.Danger]: "紅",
};
const textToStyle = {
  "藍": ButtonStyle.Primary,
  "灰": ButtonStyle.Secondary,
  "綠": ButtonStyle.Success,
  "紅": ButtonStyle.Danger,
};
function getButton(style, label) {
  return new ButtonBuilder().setStyle(style).setLabel(label ?? "\u200b").setCustomId(`perform_${styleToText[style]}_${label}`);
}

function randomSequence(length) {
  let ret = [];
  while (length--) {
    ret.push("紅藍綠灰"[~~(Math.random() * 4)]);
  }
  return ret;
}

function getGameContainer(content) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 舞蹈表演`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content));
}
