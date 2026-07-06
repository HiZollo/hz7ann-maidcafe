const { ButtonBuilder, ButtonStyle, ContainerBuilder, EmbedBuilder, MessageFlags, SeparatorSpacingSize, WebhookClient } = require('discord.js')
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
    return api_settlement_data.players.filter(player => player.hospitalized)
      .map(player => {
        const playerBalance = player.balanceBefore + player.balanceDelta
        return webhook.send({
          content: `<@${player.playerId}> 忽然暈倒在工作場所，被同事發現後叫救護車送急診。原來是因為連續工作過多而過勞，需住院三天恢復。住院期間無法進行工作，且需支付以下急診帳單。\n\n${playerBalance < 0 ? `雖然你的存款餘額不足，但醫療資源可不是免費的，所以等你三天後出院，會需要支付 ${-playerBalance} HZC 的欠款。別擔心，我們會自動挪用你的薪水來還清欠款，無需支付任何利息與手續費。` : ''}`,
          embeds: [buildHospitalizedBill(player)],
          allowedMentions: {
            parse: ['users']
          }
        })
      })

  }
}

function buildSettlementAnnouncement({ dateKey, config, shops, players, idlePlayers, snapshopts }) {
  const shopContainer = new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`# 📅 每日營業結算報告・${dateKey}`))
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
          button.setCustomId(`game_settlement-details_${dateKey}_${shopInput.shop.id}`).setLabel('結算詳細資訊').setStyle(ButtonStyle.Secondary)
        )
      )
      return 
    }

    shopContainer.addSectionComponents(section =>
      section.addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`## ${name}\n` +
                              `- 實際來客數：${Math.round(shopInput.actualCustomers)} 人（預期：${shopInput.expectedCustomers.toFixed(1)} 人）\n` +
                              `- 本日總營收：${shopInput.revenue} HZC\n` +
                              `- 出勤女僕數：${shopInput.playerCount} 人（總實際人力：${shopInput.totalActualPower.toFixed(2)}）\n` +
                              `- 平均消費：${shopInput.averageSpend} HZC\n` +
                              `- 使用的集資加成：${skillName}\n`)
      ).setButtonAccessory(button =>
        button.setCustomId(`game_settlement-details_${dateKey}_${shopInput.shop.id}`).setLabel('結算詳細資訊').setStyle(ButtonStyle.Secondary)
      )
    )
  })

  return shopContainer
}

function buildHospitalizedBill(player) {
  return new EmbedBuilder()
    .setColor(0xff0000)
    .setTitle('住院帳單')
    .setDescription(`- 救護車：25,896 HZC\n- 急診：19,198 HZC\n- 住院：23,140 HZC/天 × 3 天 = 69,420 HZC\n\n總計：114,514 HZC`)
}
