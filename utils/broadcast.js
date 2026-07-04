const { ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags, SeparatorSpacingSize, WebhookClient } = require('discord.js')
const { SPECIAL_SKILLS } = require('../game/constants')

const webhook = new WebhookClient({
  id: process.env.WEBHOOK_ID,
  token: process.env.WEBHOOK_TOKEN
})

module.exports = {
  settlement(api_settlement_data) {
    return webhook.send({
      components: [buildSettlementAnnouncement(api_settlement_data)],
      flags: MessageFlags.IsComponentsV2
    })
  },

  hospitalizedBill(api_settlement_data) {

  }
}

function buildSettlementAnnouncement({ dateKey, config, shops, players, idlePlayers, snapshopts }) {
  const shopContainer = new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`# 📅 每日營業結算報告 ‧ ${dateKey}`))
    .addSeparatorComponents(separator => separator)
  
  shops.forEach((shopInput, i) => {
    const name = shopInput.shop.name
    const skillName = shopInput.activeSpecialSkill !== 'NONE' ? SPECIAL_SKILLS[shopInput.activeSpecialSkill].name : '無'

    if (i) shopContainer.addSeparatorComponents(separator => separator.setDivider(false))
    if (!shopInput.playerCount) {
      shopContainer.addSectionComponents(section =>
        section.addTextDisplayComponents(textDisplay =>
          textDisplay.setContent(`## ${name}\n- 本日店休，無人出勤`)
        ).setButtonAccessory(button =>
          button.setCustomId(`game_settledetail_${dateKey}_${shopInput.shop.id}`).setLabel('結算詳細資訊').setStyle(ButtonStyle.Secondary)
        )
      )
      return 
    }

    shopContainer.addSectionComponents(section =>
      section.addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`## ${name}\n` +
                              `- 實際來客數：${Math.round(shopInput.actualCustomers)} 人（預期：${shopInput.expectedCustomers} 人）\n` +
                              `- 本日總營收：${shopInput.revenue} HZC\n` +
                              `- 出勤女僕數：${shopInput.playerCount} 人（總實際人力：${shopInput.totalActualPower.toFixed(2)}）\n` +
                              `- 平均消費：${shopInput.averageSpend} HZC\n` +
                              `- 使用的集資加成：${skillName}\n`)
      ).setButtonAccessory(button =>
        button.setCustomId(`game_settledetail_${dateKey}_${shopInput.shop.id}`).setLabel('結算詳細資訊').setStyle(ButtonStyle.Secondary)
      )
    )
  })

  return shopContainer
}
