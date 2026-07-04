const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, CommandInteraction, SectionBuilder, SeparatorSpacingSize, ActionRowBuilder } = require("discord.js")
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getQuest } = require("../game/catalog/quests");
const { autoSpacing } = require("../utils/spacing");
const { shuffle } = require("../utils/shuffle");
const { sleep } = require("../utils/sleep");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'serve',
  description: '滿足客人的各種需求',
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
        components: [getSuccessContainer(`雖然${apiCompleteQuestResponse.error.message}，店長還是由衷感謝你無私的貢獻`)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
    }

    return interaction.editReply({
      components: [getSuccessContainer(`恭喜你滿足了所有的客戶要求，快使用 ${commandMentions.quest} 查看你的任務進度`)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

/**
 * @param {CommandInteraction} interaction 
 */
async function startGame(interaction) {
  const round1Result = await startRound({ interaction, round: 1, nRow: 4, length: 5, prepareTimeS: 5, timeS: 11 });
  if (round1Result !== "SUCCESS") return round1Result;

  const round2Result = await startRound({ interaction, round: 2, nRow: 5, length: 6, prepareTimeS: 6, timeS: 10 });
  if (round2Result !== "SUCCESS") return round2Result;

  const round3Result = await startRound({ interaction, round: 3, nRow: 5, length: 7, prepareTimeS: 7, timeS: 9 });
  if (round3Result !== "SUCCESS") return round3Result;

  const round4Result = await startRound({ interaction, round: 4, nRow: 6, length: 8, prepareTimeS: 8, timeS: 8 });
  if (round4Result !== "SUCCESS") return round4Result;

  const round5Result = await startRound({ interaction, round: 5, nRow: 6, length: 9, prepareTimeS: 9, timeS: 7 });
  return round5Result;
}

async function startRound({ interaction, round, nRow, length, prepareTimeS, timeS }) {
  const sequence = randomSequence(nRow * 5, length);
  const tasks = randomTasks(length);
  let expireTimestamp = ~~(Date.now() / 1000) + prepareTimeS;

  const content = `
## 第 ${round}/5 輪
以下是客人需要的服務，你需要記得桌次順序並在 <t:${expireTimestamp}:R> 完成服務：
${sequence.map((n, i) => `${i}. ${tasks[i].replace("^", `${n} 號桌`).replace("%", ` ${n} 號桌`).replace("$", ` ${n} 號桌`)}`).join("\n")}
`;

  const message = await interaction.editReply({
    components: [getGameContainer(content, 0)],
    flags: MessageFlags.IsComponentsV2
  });
  await sleep(prepareTimeS * 1000);

  expireTimestamp = ~~(Date.now() / 1000) + timeS;
  await interaction.editReply({
    components: [getGameContainer(`## 第 ${round}/5 輪\n請開始依序完成客人所需的服務\n剩餘時間：<t:${expireTimestamp}:R>`, nRow)],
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
    }).then(int => parseInt(int.customId.substring("serve_".length))).catch(() => {});

    console.log(response, sequence[i]);
    if (!response) return "TIME";
    if (response !== sequence[i]) return "ORDER";

    const expireTimestamp = ~~(Date.now() / 1000) + timeS;
    const content = `## 第 ${round}/5 輪\n請開始依序完成客人所需的服務\n剩餘時間：<t:${expireTimestamp}:R>`;
    await message.edit({
      components: [getGameContainer(content, nRow)],
      flags: MessageFlags.IsComponentsV2
    });
  }

  return "SUCCESS";
}

const tables = Array.from({ length: 40 }, (_, i) => i+1);
function randomSequence(maxNum, length) {
  shuffle(tables);
  const ret = [];
  for (const table of tables) {
    if (table <= maxNum) ret.push(table);
    if (ret.length === length) break;
  }
  return ret;
}

const tasks = [
  "^需要介紹菜單", "^需要點餐", "需要送餐到$", "需要到%施魔法", "^需要蛋包飯畫盤", 
  "^需要蛋糕畫盤", "^需要加水", "^需要收空盤", "整理%的空桌", "需要到%桌邊結帳", 
  "^需要買拍立得", "^需要桌邊小遊戲", "^需要唱生日快樂歌", "需要護送%的客人出門"
];
function randomTasks(length) {
  shuffle(tasks);
  return tasks.slice(0, length);
}

function getGameContainer(content, nRow) {
  const actionRows = Array(nRow).fill().map((_, i) => {
    return new ActionRowBuilder()
    .addComponents(Array(5).fill().map((_, j) => new ButtonBuilder()
      .setCustomId(`serve_${i*5+j+1}`).setStyle(ButtonStyle.Primary).setLabel(`${i*5+j+1}`)
    ))}
  );

  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 桌邊服務`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
    .addActionRowComponents(actionRows);
}


function getSuccessContainer(content) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 桌邊服務`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content));
}
