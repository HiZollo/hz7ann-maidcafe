const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ButtonInteraction, SeparatorSpacingSize, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require("discord.js")
const { DEFAULT_SHOPS } = require("../game/constants")
const { getErrorContainer } = require('../utils/getErrorContainer')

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
        components: [await getDashboard(gm, apiPlayer.data)],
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
        return int.user.id === user.id && int.customId === "cafe-select"
      },
      time: 67_000,
      componentType: ComponentType.StringSelect
    }).catch(() => {});

    if (!respond) {
      return message.edit({
        components: [getErrorContainer('操作逾時，請重新選擇')],
        flags: MessageFlags.IsComponentsV2
      })
    }

    apiPlayer = await gm.controller.registerPlayer({ id: user.id, username: user.username, shopId: +respond.values[0] });
    if (!apiPlayer.ok) {
      console.log(apiPlayer.error)
      return message.edit({ components: [new TextDisplayBuilder({ content: `註冊失敗，請再試一次\n\n錯誤訊息：\n${apiPlayer.error.message}` })] })
    }

    message.edit({ 
      components: [await getDashboard(gm, apiPlayer.data)], 
      flags: MessageFlags.IsComponentsV2 
    })
  }
}

async function getDashboard(gm, player) {
  const checkedIn = await gm.isPlayerCheckedIn(player)
  const { transferBanned } = await gm.getConfig()
  const checkInOrQuest = checkedIn ? 
      new ButtonBuilder().setCustomId("game_quest").setLabel("查看任務").setStyle(ButtonStyle.Primary) :
      new ButtonBuilder().setCustomId("game_checkin").setLabel("簽到排班").setStyle(ButtonStyle.Success)

  const container = new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent("## 個人中心")
    )
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))

  if (checkedIn) container.addTextDisplayComponents(textDisplay => textDisplay.setContent(`歡迎回來 HiZollo 女僕街！\n\n目前所屬店家：${player.shop.name}\n\n你可以去完成今日店長交代的任務，為所在的咖啡廳貢獻更多人力值，也可以去逛街或建設自己的店家。`))
  else container.addTextDisplayComponents(textDisplay => textDisplay.setContent(`歡迎回來 HiZollo 女僕街！\n\n目前所屬店家：${player.shop.name}\n\n你可以選擇簽到，加入咖啡廳排班出勤，為今天的店家貢獻一點人力值，也可以去逛街或建設自己的店家。簽到後，你會收到店長指派的任務。`))

  container.addSeparatorComponents(separator => separator.setDivider(true))
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        checkInOrQuest,
        new ButtonBuilder().setCustomId("game_transfer").setLabel("轉生").setStyle(ButtonStyle.Danger).setDisabled(checkedIn || transferBanned),
      )
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        new ButtonBuilder().setCustomId("game_profile").setLabel("個人檔案").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId("game_cafe").setLabel("咖啡廳資訊").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId("game_store").setLabel("去逛街").setStyle(ButtonStyle.Primary),
      )
    )

  return container
}


const notRegistered = new ContainerBuilder()
  .setAccentColor(0xffb6c1)
  .addTextDisplayComponents(textDisplay => 
    textDisplay.setContent("歡迎來到 HiZollo 女僕街，請選擇你中意的咖啡廳")
  )
  .addActionRowComponents(actionRow =>
    actionRow.setComponents(
      new StringSelectMenuBuilder()
        .setCustomId("cafe-select")
        .setOptions(DEFAULT_SHOPS.map(({ id, name }) => ({ label: name, value: `${id}` })))
    )
  )
