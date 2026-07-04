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

    const gameResult = await startGame(interaction, player.shopId);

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
async function startGame(interaction, shopId) {
  const round1Result = await startRound({ interaction, shopId, round: 1, length: 5, memorizeTimeS: 3, timeS: 11 });
  if (round1Result !== "SUCCESS") return round1Result;

  const round2Result = await startRound({ interaction, shopId, round: 2, length: 6, memorizeTimeS: 3, timeS: 10 });
  if (round2Result !== "SUCCESS") return round2Result;

  const round3Result = await startRound({ interaction, shopId, round: 3, length: 7, memorizeTimeS: 3, timeS: 9 });
  if (round3Result !== "SUCCESS") return round3Result;

  const round4Result = await startRound({ interaction, shopId, round: 4, length: 8, memorizeTimeS: 3, timeS: 8 });
  if (round4Result !== "SUCCESS") return round4Result;

  const round5Result = await startRound({ interaction, shopId, round: 5, length: 9, memorizeTimeS: 3, timeS: 7 });
  return round5Result;
}

async function startRound({ interaction, shopId, round, length, memorizeTimeS, timeS }) {
  const sequence = randomSequence(shopId, length);
  const tasks = randomTasks(length);

  let message;
  for (let i = 0; i < length; i++) {
    const n = sequence[i];
    const content = `
## 第 ${round}/5 輪
接下來會依序出現客人需要的服務，你需要記得桌次順序並依序點擊按鈕完成服務：
- 服務 ${i+1}/${length}：${tasks[i].replace("^", `${n} 桌`).replace("%", ` ${n} 桌`).replace("$", ` ${n} 桌`)}
`;
    message = await interaction.editReply({
      components: [getGameContainer(content, 0)],
      flags: MessageFlags.IsComponentsV2
    });
    await sleep(memorizeTimeS * 1000);
  }

  await sleep(1_000);

  expireTimestamp = ~~(Date.now() / 1000) + timeS;
  await interaction.editReply({
    components: [getGameContainer(`## 第 ${round}/5 輪\n請開始依序完成客人所需的服務\n剩餘時間：<t:${expireTimestamp}:R>`, shopId)],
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
    }).then(int => int.customId.substring("serve_".length)).catch(() => {});

    if (!response) return "TIME";
    if (response !== sequence[i]) return "ORDER";

    const expireTimestamp = ~~(Date.now() / 1000) + timeS;
    const content = `## 第 ${round}/5 輪\n請開始依序完成客人所需的服務\n剩餘時間：<t:${expireTimestamp}:R>`;
    await message.edit({
      components: [getGameContainer(content, shopId)],
      flags: MessageFlags.IsComponentsV2
    });
  }

  return "SUCCESS";
}

function randomSequence(shopId, length) {
  shuffle(tables[shopId]);
  return tables[shopId].slice(0, length);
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

function getGameContainer(content, shopId) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 桌邊服務`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
    .addActionRowComponents(buttons[shopId] ?? []);
}

function getSuccessContainer(content) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 桌邊服務`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content));
}

const layouts = [
   null, 
  [
    [ "1",   "2",   "3",   "4",   "5"],
    [ "6",   "7",   "8",   "9",  "10"],
    ["11",  "12",  null,  "13",  "14"],
    ["15",  "16",  null,  "17",  "18"],
    ["19",  "20",  "21",  "22",  "23"],
    ["24",  "25",  "26",  "27",  "28"],
  ], [
    [ "1",   "2",   "3",   "4",   "5"],
    [ "6",   "7",   "8",   "9",  "10"],
    ["11",  "12",  "13",  "14",  "15"],
    ["16",  "17",  "18",  "19",  "20"],
    ["21",  "22",  "23",  "24",  "25"],
    ["26",  "27",  "28",  "29",  "30"],
  ], [
    ["A1",  "A2",  "A3",  "A4",  "A5"],
    ["A6",  "A7",  "A8",  "A9", "A10"],
    ["B1",  "B2",  "B3",  "B4",  "B5"],
    ["B6",  "B7",  "B8",  "B9", "B10"],
    ["C1",  "C2",  "C3",  "C4",  "C5"],
    ["C6",  "C7",  "C8",  "C9", "C10"],
  ], [
    ["A1",  "A2",  "A3",  "A4",  "A5"],
    ["A6",  null,  "A7",  null,  "A8"],
    ["B1",  "B2",  "B3",  "B4",  "B5"],
    ["B6",  "B7",  "B8",  "B9", "B10"],
    ["C1",  null,  "C2",  null,  "C3"],
    ["C4",  "C5",  "C6",  "C7",  "C8"],
  ]
];

const tables = layouts.map(layout => layout?.flat().filter(t => t));

const buttons = layouts.map(layout => {
  if (!layout) return null;
  return layout.map((row, i) => new ActionRowBuilder()
    .addComponents(row.map((table, j) => {
      if (!table) return new ButtonBuilder().setCustomId(`serve_empty_${i}_${j}`).setStyle(ButtonStyle.Secondary).setLabel("\u200b").setDisabled(true);
      const style = 
        table.startsWith("A") ? ButtonStyle.Primary :
        table.startsWith("B") ? ButtonStyle.Success :
        table.startsWith("C") ? ButtonStyle.Danger  : ButtonStyle.Primary;
      return new ButtonBuilder().setCustomId(`serve_${table}`).setStyle(style).setLabel(table);
    })
  ))
});