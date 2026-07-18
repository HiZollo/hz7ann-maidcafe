const { MessageFlags } = require('discord.js')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { wrapTextInContainer } = require('../utils/wrapTextInContainer')

module.exports = {
  type: 'CHAT_INPUT',
  name: 'leaderboard',
  description: '顯示 HiZollo 女僕街目前的競爭狀況',
  options: [{
    type: 'SUB_COMMAND',
    name: 'maid',
    description: '顯示 HiZollo 女僕街中的女僕資產排行'
  }, {
    type: 'SUB_COMMAND',
    name: 'fatigue',
    description: '顯示 HiZollo 女僕街中的女僕疲勞排行'
  }, {
    type: 'SUB_COMMAND',
    name: 'cafe',
    description: '顯示 HiZollo 女僕街中的咖啡廳單日營業額排行'
  }],
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()

    const type = interaction.options.getSubcommand()

    try {
      if (type === 'maid') {
        const topMaids = await interaction.client.gm.db.player.findMany({
          orderBy: { hzcBalance: 'desc' },
          take: 10,
          include: { shop: true }
        })

        const leaderboard = wrapTextInContainer('# HiZollo 女僕街資產排行榜')
          .addSeparatorComponents(separator => separator.setDivider(false))

        if (topMaids.length === 0) {
          leaderboard.addTextDisplayComponents(textDisplay => textDisplay.setContent('目前女僕街尚無任何女僕登記。'))
          return interaction.editReply({
            components: [leaderboard],
            flags: MessageFlags.IsComponentsV2
          })
        }

        let description = topMaids.map((maid, index) => {
          const rank = `${index + 1}`.padStart(2, ' ')
          return `\`${rank}.\` <@${maid.id}>｜${maid.hzcBalance} HZC｜${maid.shop.name}`;
        }).join('\n')

        leaderboard.addTextDisplayComponents(textDisplay => textDisplay.setContent(description))

        const apiResponse = await interaction.client.gm.controller.getPlayer(interaction.user.id)

        if (apiResponse.ok) {
          const queryingPlayer = apiResponse.data
          if (!topMaids.some(maid => maid.id === queryingPlayer.id)) {
            const higherBalanceCount = await interaction.client.gm.db.player.count({
              where: { hzcBalance: { gt: queryingPlayer.hzcBalance } }
            })
            const playerRank = higherBalanceCount + 1
            leaderboard.addSeparatorComponents(separator => separator.setDivider(false))
              .addTextDisplayComponents(textDisplay =>
                textDisplay.setContent(`\`${playerRank}.\` <@${interaction.user.id}>｜${queryingPlayer.hzcBalance} HZC｜${queryingPlayer.shop.name}`)
              )
          }
        }

        return interaction.editReply({
          components: [leaderboard],
          flags: MessageFlags.IsComponentsV2
        })
      }

      if (type === 'fatigue') {
        const topMaids = await interaction.client.gm.db.player.findMany({
          orderBy: { fatigue: 'desc' },
          take: 10,
          include: { shop: true }
        })

        const leaderboard = wrapTextInContainer('# HiZollo 女僕街疲勞排行榜')
          .addTextDisplayComponents(textDisplay => textDisplay.setContent('這是 HiZollo 女僕街閃閃發亮的背後，認真工作的女僕累積的疲勞列表。\n榜單上的女僕可能要注意喔：累積的疲勞是會嚴重降低隔天的服務品質與工作效率的！再優秀的女僕也需要休息，在努力工作的同時照顧好自己，才能隨時以最完美的笑容迎接主人與大小姐的到來。'))
          .addSeparatorComponents(separator => separator.setDivider(false))

        if (topMaids.length === 0) {
          leaderboard.addTextDisplayComponents(textDisplay => textDisplay.setContent('目前女僕街尚無任何女僕登記。'))
          return interaction.editReply({
            components: [leaderboard],
            flags: MessageFlags.IsComponentsV2
          })
        }

        let description = topMaids.map((maid, index) => {
          const rank = `${index + 1}`.padStart(2, ' ')
          return `\`${rank}.\` <@${maid.id}>｜${maid.fatigue} ｜${maid.shop.name}`;
        }).join('\n')

        leaderboard.addTextDisplayComponents(textDisplay => textDisplay.setContent(description))

        const apiResponse = await interaction.client.gm.controller.getPlayer(interaction.user.id)

        if (apiResponse.ok) {
          const queryingPlayer = apiResponse.data
          if (!topMaids.some(maid => maid.id === queryingPlayer.id)) {
            const higherFatigueCount = await interaction.client.gm.db.player.count({
              where: { fatigue: { gt: queryingPlayer.fatigue } }
            })
            const playerRank = higherFatigueCount + 1
            leaderboard.addSeparatorComponents(separator => separator.setDivider(false))
              .addTextDisplayComponents(textDisplay =>
                textDisplay.setContent(`\`${playerRank}.\` <@${interaction.user.id}>｜${queryingPlayer.fatigue} ｜${queryingPlayer.shop.name}`)
              )
          }
        }

        return interaction.editReply({
          components: [leaderboard],
          flags: MessageFlags.IsComponentsV2
        })
      }

      if (type === 'cafe') {
        const apiShops = await interaction.client.gm.controller.listShops()
        if (!apiShops.ok) {
          return interaction.editReply({
            components: [getErrorContainer('查詢店家失敗，請聯繫女僕街管理員')],
            flags: MessageFlags.IsComponentsV2
          })
        }

        const shops = apiShops.data

        if (!shops.length) {
          return interaction.editReply({
            components: [getErrorContainer('女僕街中目前沒有店家')],
            flags: MessageFlags.IsComponentsV2
          })
        }

        const records = await Promise.all(
          shops.map(async (shop) => {
            const peakSnapshot = await interaction.client.gm.db.shopSnapshot.findFirst({
              where: { shopId: shop.id },
              orderBy: { revenue: 'desc' }
            })

            if (peakSnapshot) {
              const affiliations = await interaction.client.gm.db.playerShopAffiliation.findMany({
                where: {
                  shopId: shop.id,
                  startDateKey: { lte: peakSnapshot.dateKey },
                  OR: [
                    { endDateKey: null },
                    { endDateKey: { gte: peakSnapshot.dateKey } }
                  ]
                },
                include: { player: true }
              })

              return {
                shopId: shop.id,
                shopName: shop.name,
                revenue: peakSnapshot.revenue,
                dateKey: peakSnapshot.dateKey,
                customers: peakSnapshot.actualCustomers,
                players: affiliations.map(aff => aff.player.id)
              }
            }

            return {
              shopId: shop.id,
              shopName: shop.name,
              revenue: 0,
              dateKey: '無歷史紀錄',
              customers: 0,
              players: []
            }
          })
        )

        records.sort((a, b) => b.revenue - a.revenue);

        const leaderboard = wrapTextInContainer('# HiZollo 女僕街單日營業額排行榜')
          .addSeparatorComponents(separator => separator.setDivider(false))

        records.forEach((record, index) => {
          const playerMentions = record.players.length ? record.players.map(id => `<@${id}>`) : ['無登記在職女僕']
          leaderboard.addTextDisplayComponents(textDisplay =>
            textDisplay.setContent(`## #${index + 1} ${record.shopName}\n- 營業額：${record.revenue} HZC\n- 記錄日期：${record.dateKey}\n- 當時在職女僕：${playerMentions.join('、')}`)
          )
        })

        return interaction.editReply({
          components: [leaderboard],
          flags: MessageFlags.IsComponentsV2
        })
      }

    } catch (err) {
      console.error(err)
      return interaction.editReply({
        components: [getErrorContainer('取得排行榜失敗，請聯繫女僕街管理員')],
        flags: MessageFlags.IsComponentsV2
      })
    }
  }
}
