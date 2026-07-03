const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SeparatorSpacingSize } = require("discord.js")

module.exports = {
  type: 'CHAT_INPUT',
  name: 'welcome',
  description: '歡迎來到 HiZollo 女僕街',
  async execute(interaction) {
    await interaction.deferReply()

    const apiPlayer = await interaction.client.gm.controller.getPlayer(interaction.user.id)
    return await interaction.editReply({
      components: [apiPlayer.ok ? registered : notRegistered],
      flags: MessageFlags.IsComponentsV2
    })
  }
}

const registered = new ContainerBuilder()
  .setAccentColor(0xffaaaa)
  .addTextDisplayComponents(textDisplay => 
    textDisplay.setContent("歡迎回來 HiZollo 女僕街，你可以點擊下方按鈕開始這一天")
  )
  .addSeparatorComponents(separator => separator)
  .addActionRowComponents(actionRow =>
    actionRow.setComponents(
      new ButtonBuilder().setLabel("個人中心").setCustomId("game_start").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setLabel("活動手冊").setStyle(ButtonStyle.Link).setURL("https://app.notion.com/p/HiZollo-3873f0228446804a8be9eec96d4b0e90?pvs=25#3873f022844680f9881fd079d9a94083"),
      new ButtonBuilder().setLabel("支持我們").setEmoji("🤍").setStyle(ButtonStyle.Link).setURL("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    )
  )

const notRegistered = new ContainerBuilder()
  .setAccentColor(0xffb6c1)
  .addTextDisplayComponents(textDisplay => 
    textDisplay.setContent("歡迎來到 HiZollo 女僕街，你可以點擊下方按鈕加入")
  )
  .addSeparatorComponents(separator => separator)
  .addActionRowComponents(actionRow =>
    actionRow.setComponents(
      new ButtonBuilder().setLabel("加入").setCustomId("game_start").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setLabel("活動手冊").setStyle(ButtonStyle.Link).setURL("https://app.notion.com/p/HiZollo-3873f0228446804a8be9eec96d4b0e90?pvs=25#3873f022844680f9881fd079d9a94083"),
      new ButtonBuilder().setLabel("支持我們").setEmoji("🤍").setStyle(ButtonStyle.Link).setURL("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    )
  )
