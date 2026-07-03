const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SeparatorSpacingSize, StringSelectMenuBuilder, ComponentType, TextDisplayBuilder } = require('discord.js')
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require("../game/constants")
const { getErrorContainer } = require('../utils/getErrorContainer')
const { wrapTextInContainer } = require('../utils/wrapTextInContainer')
const { commandMentions } = require('../utils/commandMentions')
const { preSpacing, postSpacing, autoSpacing } = require('../utils/spacing')

module.exports = {
  name: 'transfer',
  description: '轉生',
  async execute(interaction, args) {
    if (!interaction.deferred) await interaction.deferReply()

    const apiPlayer = await interaction.client.gm.controller.getPlayer(interaction.user.id)
    if (!apiPlayer.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const player = apiPlayer.data

    const message = await interaction.fetchReply()

    let newCafeId

    if (args?.[0]) {
      newCafeId = +args[0]
      if (newCafeId === player.shopId) {
        return interaction.editReply({
          components: [getErrorContainer(`你已經在${autoSpacing(player.shop.name)} 了`)],
          flags: MessageFlags.IsComponentsV2
        })
      }
    } else {
      await interaction.editReply({
        components: [getTransferSelector(player)],
        flags: MessageFlags.IsComponentsV2
      })

      const respond = await message.awaitMessageComponent({
        filter: async i => {
          await i.deferUpdate()
          return i.user.id === interaction.user.id && i.customId === 'cafe-select'
        },
        time: 60e3,
        componentType: ComponentType.StringSelect
      }).catch(console.error)

      if (!respond) {
        return message.edit({
          components: [getErrorContainer('操作逾時，請再試一次')]
        })
      }

      newCafeId = +respond.values[0]
    }

    const newCafe = DEFAULT_SHOPS.find(s => s.id === newCafeId)

    interaction.editReply({
      components: [getTransferConfirmation(apiPlayer.data, newCafe.name)],
      flags: MessageFlags.IsComponentsV2
    })

    const confirmation = await message.awaitMessageComponent({
      filter: async i => {
        await i.deferUpdate()
        return i.user.id === interaction.user.id && (i.customId === 'transfer-confirm' || i.customId === 'transfer-cancel')
      },
      time: 60e3,
      componentType: ComponentType.Button
    }).catch(console.error)

    if (!confirmation) {
      return message.edit({
        components: [getErrorContainer('已取消轉店手續，請再試一次')]
      })
    }

    const yes = confirmation.customId === 'transfer-confirm'

    if (!yes) {
      return message.edit({
        components: [wrapTextInContainer(`## 轉店取消\n很高興聽到你願意繼續留在${preSpacing(player.shop.name)}，期待繼續看到你與同事們的合作`)]
      })
    }

    const apiResponse = await interaction.client.gm.controller.transferShop({ playerId: interaction.user.id, targetShopId: newCafeId }) 

    if (apiResponse.ok) {
      return message.edit({
        components: [wrapTextInContainer(`## 轉店成功\n${interaction.user} 從${autoSpacing(player.shop.name)}畢業了，並立即轉生至${preSpacing(apiResponse.data.player.shop.name)}，我們祝福他有更好的打工體驗`)]
      })
    }

    switch (apiResponse.error.code) {
      case 'INSUFFICIENT_FUNDS':
        return message.edit({
          components: [getErrorContainer(`你的餘額不足以讓你轉生，請先多打幾天工累積資產`)]
        })
      case 'PLAYER_HOSPITALIZED':
        return message.edit({
          components: [getErrorContainer(`你正在住院中，病情嚴重無法聯絡店長，請等出院後再聯絡店長討論轉生`)]
        })
      case 'VALIDATION_ERROR':
        return message.edit({
          components: [getErrorContainer(apiResponse.error.message)]
        })
      default:
        console.error(apiResponse.error)
        return message.deti({
          components: [getErrorContainer('遊戲好像出了一點問題，請聯絡 HiZollo 女僕街管理員，或再試一次')]
        })
    }
  }
}

function getTransferSelector(player) {
  return new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`很遺憾聽到你要離開${preSpacing(player.shop.name)}，請問你想轉生至哪間咖啡廳？`)
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        new StringSelectMenuBuilder()
          .setCustomId("cafe-select")
          .setOptions(DEFAULT_SHOPS.filter(shop => shop.id != player.shop.id).map(({ id, name }) => ({ label: name, value: `${id}` })))
      )
    )
}

function getTransferConfirmation(player, selectCafeName) {
  return new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay =>
      textDisplay.setContent(`你確定要從${autoSpacing(player.shop.name)}轉生到${autoSpacing(selectCafeName)}嗎？這會花費你 ${GAME_CONSTANTS.transferCost} HZC。`)
    )
    .addSeparatorComponents(separator =>
      separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    )
    .addActionRowComponents(actionRow =>
      actionRow.setComponents(
        new ButtonBuilder().setCustomId('transfer-confirm').setLabel('確認').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('transfer-cancel').setLabel('取消').setStyle(ButtonStyle.Danger)
      )
    )
}
