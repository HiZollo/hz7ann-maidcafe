const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder, CommandInteraction, SectionBuilder, SeparatorSpacingSize, ActionRowBuilder } = require("discord.js")
const { getTaipeiDateKey } = require("../game/time");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { commandMentions } = require('../utils/commandMentions');
const { fatigueCheck } = require("../utils/fatigueCheck");
const { getQuest } = require("../game/catalog/quests");
const { autoSpacing } = require("../utils/spacing");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'shake',
  description: '製作一杯指定魔力值的女僕特調',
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

    const apiCompleteQuestResponse = await gm.controller.completeQuest({ playerId: player.id, questId: "shake" });
    if (!apiCompleteQuestResponse.ok) {
      return await interaction.editReply({
        components: [getSuccessContainer(`雖然${apiCompleteQuestResponse.error.message}，店長還是由衷感謝你無私的貢獻`)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
    }

    return interaction.editReply({
      components: [getSuccessContainer(`恭喜你成功注入了客人指定的魔力值，快使用 ${commandMentions.quest} 查看你的任務進度`)],
      flags: MessageFlags.IsComponentsV2
    });
  }
}

const actions = [
  { name: "靜置", description: "讓魔力降低六倍", action: (a) => (~~(a / 6)) % 100 },
  { name: "施法", description: "讓魔力提高七倍", action: (a) => (a * 7) % 100 },
  { name: "搖晃", description: "讓魔力位數對調", action: (a) => ((a % 10) * 10 + ~~(a / 10)) % 100 },
];

/**
 * @param {CommandInteraction} interaction 
 */
async function startGame(interaction) {
  let score = 50;
  const target = initializeTarget(score);

  const message = await interaction.editReply({ 
    components: [getGameContainer(target, score)],
    flags: MessageFlags.IsComponentsV2
  });

  while (target !== score) {
    const response = await message.awaitMessageComponent({
      filter: async int => {
        if (!int.customId.startsWith("shake")) return false;
        if (int.user.id !== interaction.user.id) return false;
        await int.deferUpdate();
        return true;
      },
      time: 67_000,
      componentType: ComponentType.Button
    }).then(async pressedButton => {
      const index = parseInt(pressedButton.customId["shake_".length]);

      score = actions[index].action(score);
      await pressedButton.editReply({
        components: [getGameContainer(target, score)],
        flags: MessageFlags.IsComponentsV2
      });
      return true;
    }).catch(() => {});

    if (!response) return false;
  }

  return true;
}

function initializeTarget(init) {
  let ret = init;
  do {
    ret = 1 + ~~(Math.random() * 99);
  } while (ret === init);
  return ret;
}

function getGameContainer(target, score) {
  const content = `
客人想要一杯魔力值是 **${target}** 的女僕特調
目前的魔力值是 \`${score}\`
### 操作
${actions.map(({ name, description }) => `- ${name}：${description}`).join("\n")}
- 注意，魔力值只要超過 100 就會以 100 為單位直接溢出
`;
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 調配飲料`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
    .addActionRowComponents(actionRow => actionRow.addComponents(
      actions.map(({ name }, i) => new ButtonBuilder()
        .setCustomId(`shake_${i}`).setStyle(ButtonStyle.Primary).setLabel(name)
      )
    ));
}

function getSuccessContainer(content) {
  return new ContainerBuilder()
    .setAccentColor(0xaaffaa)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 🌟 調配飲料`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content));
}