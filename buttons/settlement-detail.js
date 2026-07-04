const Big = require('big.js')
const { ContainerBuilder, MessageFlags } = require('discord.js')
const { getErrorContainer } = require('../utils/getErrorContainer')

module.exports = {
  name: 'settlement-details',
  description: '顯示每日結算的細節',
  async execute(interaction, args) {
    if (!interaction.deferred) await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    const dateKey = args[0]
    const shopId = +args[1]

    const apiResponse = await interaction.client.gm.controller.getSnapshots(dateKey)

    if (!apiResponse.ok) {
      return interaction.editReply({
        components: [getErrorContainer('獲取結算資訊時出了一點問題')],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
      })
    }

    const snapshots = apiResponse.data
    const snapshot = snapshots.find(snapshot => snapshot.shopId === shopId)

    if (!snapshot) {
      return interaction.editReply({
        components: [getErrorContainer('找不到結算資料，可能是店鋪編號有誤')],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
      })
    }

    return interaction.editReply({
      components: [buildSettlementDetails(snapshot, interaction.user.id)],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    })

  }
}

function buildSettlementDetails(snapshot, playerId) {
  const playerCount = snapshot.playerCount
  const totalRawPower = roundToNDecimal(snapshot.totalRawPower, 4)
  const totalActualPower = roundToNDecimal(snapshot.totalActualPower, 6)
  const attractionApplied = roundToNDecimal(snapshot.attractionApplied, 5)
  const utilityApplied = roundToNDecimal(snapshot.utilityApplied, 5)
  const averageSpend = snapshot.averageSpend
  const marketShare = roundToNDecimal(100 * snapshot.marketShare, 2)
  const gammaPrime = roundToNDecimal(snapshot.gammaPrime, 5)
  const kEffective = roundToNDecimal(snapshot.kEffective)
  const efficiency = roundToNDecimal(snapshot.efficiency)
  const expectedCustomers = roundToNDecimal(snapshot.expectedCustomers)
  const actualCustomers = roundToNDecimal(snapshot.actualCustomers)
  const error = snapshot.expectedCustomers > 0 ? new Big(snapshot.actualCustomers)
      .minus(snapshot.expectedCustomers)
      .div(snapshot.expectedCustomers)
      .times(100)
      .round(2, Big.roundHalfUp)
      .toNumber() : 0
  const revenue = snapshot.revenue
 
  const shopContainer = new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`# ${snapshot.shop.name}・${snapshot.dateKey}`))
    .addSeparatorComponents(separator => separator)
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`- 出勤女僕數：${playerCount}\n- 總人力值（帳面）：${totalRawPower}\n- 總人力值（實際）：${totalActualPower}`)
    )
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`- 品牌吸引力：${attractionApplied}\n- 員工利用率：${utilityApplied}\n- 平均消費：${averageSpend}`)
    )
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`- 市場份額：${marketShare}%\n- 實際利用效率：${gammaPrime}\n- 實際人力運用指標：${kEffective}\n- 店舖效率：${efficiency}`)
    )
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`- 預計客流：${expectedCustomers}\n- 實際客流：${actualCustomers}\n- 誤差：${error > 0 ? '+' : ''}${error}%`)
    )
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`總營收：${revenue} HZC`)
    )

  const playerSnapshot = snapshot.players.find(playerSnapshot => playerSnapshot.playerId === playerId)
  if (playerSnapshot) {
    shopContainer.addSeparatorComponents(separator => separator)
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 你的貢獻\n- 人力值（帳面）：${playerSnapshot.rawPower}\n- 人力值（實際）：${playerSnapshot.actualPower}\n- 薪水：${playerSnapshot.salary} HZC`)
      )
  }

  return shopContainer
}

function roundToNDecimal(number, N = 3) {
  return new Big(number)
    .round(N, Big.roundHalfUp)
    .toNumber()
}
