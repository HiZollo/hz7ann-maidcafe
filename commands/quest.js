const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, CommandInteraction, SectionBuilder, SeparatorSpacingSize } = require("discord.js")
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getQuest } = require("../game/catalog/quests");
const { autoSpacing } = require("../utils/spacing");
const { makeProgressBar } = require("../utils/makeProgressBar");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'quest',
  description: '查看女僕今日的任務清單',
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
        components: [getErrorContainer(`查詢用戶資料時出了一點問題`)],
        flags: MessageFlags.IsComponentsV2
      });
    }
    const { dailyState } = apiDailyState.data;
    if (!dailyState?.quests) {
      return interaction.editReply({
        components: [getErrorContainer(`你今天尚未簽到，請使用 ${commandMentions.checkin} 來簽到！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    return interaction.editReply({ 
      components: [getQuestList(player, dailyState.quests)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

function getQuestList(player, quests) {
  const questSections = quests.map(playerQuest => {
    const quest = getQuest(playerQuest.questId);
    const emoji = playerQuest.claimed ? "\\🟢" : playerQuest.completed ? "\\🟡" : "\\⚪";

    const current = playerQuest.completed ? (quest.targetProgress ?? 1) : (playerQuest.progress ?? 0);
    const target = quest.targetProgress ?? 1;
    const color = playerQuest.claimed ? "GREEN" : playerQuest.completed ? "YELLOW" : "WHITE";
    const content = `**${emoji} ${quest.name}**\n${makeProgressBar({ current, target, length: 10, color })}\n${quest.description}`;

    return new SectionBuilder()
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
      .setButtonAccessory(button => button
        .setCustomId(`game_claim_${player.id}_${playerQuest.questId}`)
        .setStyle(playerQuest.completed ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setLabel(playerQuest.claimed ? "已領取" : playerQuest.completed ? "點擊領取" : "未完成")
        .setDisabled(playerQuest.claimed || !playerQuest.completed)
      )
  });
  const completedQuests = quests.filter(q => q.completed);

  const description = completedQuests.length === quests.length ?
    `以下是店長今日交派給${autoSpacing(player.username)}的任務清單，恭喜你今天完成了所有任務！` :
    `以下是店長今日交派給${autoSpacing(player.username)}的任務清單，你還有任務沒完成，在今天結束之前趕快完成吧！`;

  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 📝 任務清單`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(description))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`### 任務進度（${completedQuests.length}/${quests.length} 已完成）`))
    .addSectionComponents(...questSections);
}

