const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require("discord.js")
const { DEFAULT_SHOPS } = require("../game/constants");
const { getTaipeiDateKey } = require("../game/time");

module.exports = {
  name: 'start',
  description: '加入女僕咖啡廳',
  async execute(interaction) {
    if (!interaction.deferred) {
      await interaction.deferReply()
    }

    const { client: { gm }, user } = interaction;

    let apiPlayer = await gm.controller.getPlayer(user.id)
    if (apiPlayer.ok) {
      return await interaction.editReply({
        components: [getDashboard(gm, apiPlayer.data)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const message = await interaction.editReply({
      components: [notRegistered],
      flags: MessageFlags.IsComponentsV2
    })

    const respond = await message.awaitMessageComponent({
      filter: async (int) => {
        await int.deferUpdate()
        return int.user.id === user.id && int.customId === "game_cafe-select"
      },
      time: 67_000,
      componentType: ComponentType.StringSelect
    }).catch(() => {});

    if (!respond) {
      return message.edit("你已經死了")
    }
    
    apiPlayer = await gm.controller.registerPlayer({ id: user.id, username: user.username, shopId: +respond.values[0] });
    if (!apiPlayer.ok) {
      console.log(apiPlayer.error)
      return message.edit({ components: [new TextDisplayBuilder({ content: `註冊失敗，請再試一次\n\n錯誤訊息：\n${apiPlayer.error.message}` })] })
    }

    message.edit({ 
      components: [getDashboard(gm, apiPlayer.data)], 
      flags: MessageFlags.IsComponentsV2 
    })
  }
}

function getDashboard(gm, player) {
  const checkedIn = gm.isPlayerCheckedInToday(player)
  const checkInOrQuest = checkedIn ?
    new ButtonBuilder().setCustomId("game_quest").setLabel("查看任務").setStyle(ButtonStyle.Primary) :
    new ButtonBuilder().setCustomId("game_checkin").setLabel("簽到排班").setStyle(ButtonStyle.Success)

  return new ContainerBuilder()
    .setAccentColor(0xffaaaa)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent("## 個人中心\n請開始你一天的工作")
    )
    .addSeparatorComponents(separator =>
      separator.setDivider(true)
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        checkInOrQuest,
        new ButtonBuilder().setCustomId("game_transfer").setLabel("轉生").setStyle(ButtonStyle.Secondary),
      )
    )
}


const notRegistered = new ContainerBuilder()
  .setAccentColor(0xffaaaa)
  .addTextDisplayComponents(textDisplay => 
    textDisplay.setContent("歡迎來到 HiZollo 女僕街，請選擇你中意的咖啡廳")
  )
  .addActionRowComponents(actionRow =>
    actionRow.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId("game_cafe-select")
        .setOptions(DEFAULT_SHOPS.map(({ id, name }) => ({ label: name, value: `${id}` })))
    )
  )
