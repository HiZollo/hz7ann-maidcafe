const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js')
const { REWARD_POOL_IDS, REWARD_POOL_TYPES, SPECIAL_SKILL_IDS, SPECIAL_SKILLS } = require('../game/constants')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { wrapTextInContainer } = require('../utils/wrapTextInContainer')
const { commandMentions } = require('../utils/commandMentions')
const { autoSpacing, postSpacing } = require('../utils/spacing')

const translate = {
  'upgrade-cafe': '建設',
  'event-fund': '集資',
}

module.exports = {
  name: 'pool',
  description: '集資建設所在店家',
  async execute(interaction, args) {
    if (!interaction.deferred) await interaction.deferReply()

    const category = args[0] // upgrade-cafe, event-fund
    const cafeId = +args[1]
    const type = args[2] // attarction, utility, event, newMenu, newUniform

    const apiPlayer = await interaction.client.gm.controller.getPlayer(interaction.user.id)
    if (!apiPlayer.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      })
    } 

    const player = apiPlayer.data

    if (cafeId !== player.shopId) {
      return interaction.editReply({
        components: [getErrorContainer(`這不是你所在的咖啡廳，所以你無法參與建設。請使用 ${commandMentions.cafe} 來檢視自己所在的店家。`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    if (category === 'event-fund' && player.shop.activeSpecialSkill !== SPECIAL_SKILL_IDS.none) {
      return interaction.editReply({
        components: [getErrorContainer(`${postSpacing(player.shop.name)}今日已觸發「${SPECIAL_SKILLS[player.shop.activeSpecialSkill].name}」加成`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const reply = await interaction.editReply({
      components: [buildStatusQuoComponent(category, type, player.shop)],
      flags: MessageFlags.IsComponentsV2
    })

    const buttonInteraction = await reply.awaitMessageComponent({
      filter: i => i.user.id === interaction.user.id && (i.customId === 'pool' || i.customId === 'cancel'),
      time: 60e3
    }).catch(console.error)

    if (!buttonInteraction) {
      return reply.edit({
        components: [getErrorContainer('操作逾時，請重試一次')],
        flags: MessageFlags.IsComponentsV2
      })
    }

    if (buttonInteraction.customId === 'cancel') {
      return buttonInteraction.update({
        components: [new ContainerBuilder()
          .setAccentColor(0xffb6c1)
          .addTextDisplayComponents(textDisplay => textDisplay.setContent(`# 取消${translate[category]}`))
          .addSeparatorComponents(separator => separator.setDivider(false))
          .addTextDisplayComponents(textDisplay => textDisplay.setContent(`${interaction.user} 已取消對${autoSpacing(player.shop.name)}的${translate[category]}`))
        ],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const modal = new ModalBuilder()
      .setCustomId(`pool_modal_${buttonInteraction.id}`)
      .setTitle('投入資金')
      .addLabelComponents(label =>
        label.setLabel('請輸入您要投入的金額（HZC）')
          .setTextInputComponent(textInput =>
            textInput.setCustomId('pool_amount').setStyle(TextInputStyle.Short).setPlaceholder('500').setRequired(true)
          )
      )

    await buttonInteraction.showModal(modal)

    const modalSubmit = await buttonInteraction.awaitModalSubmit({
      filter: (i) => i.customId === `pool_modal_${buttonInteraction.id}` && i.user.id === interaction.user.id,
      time: 60e3
    }).catch(console.error)


    if (!modalSubmit) {
      return buttonInteraction.editReply({
        components: [getErrorContainer('操作逾時，請重試一次')],
        flags: MessageFlags.IsComponentsV2
      })
    }

    await modalSubmit.deferUpdate()
    const amount = Math.floor(+modalSubmit.fields.getTextInputValue('pool_amount'))

    if (isNaN(amount) || amount <= 0) {
      return modalSubmit.followUp({
        components: [getErrorContainer('請輸入有效的正整數金額！')],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const apiResponse = category === 'upgrade-cafe' ?
      await interaction.client.gm.controller.contributeRewardPool({
        playerId: interaction.user.id,
        poolType: REWARD_POOL_TYPES[REWARD_POOL_IDS[type]].id,
        amount
      }) : await interaction.client.gm.controller.contributeSpecialSkill({
        playerId: interaction.user.id,
        skillId: SPECIAL_SKILLS[SPECIAL_SKILL_IDS[type]].id,
        amount
      })

    if (apiResponse.ok) {
      switch (category) {
        case 'upgrade-cafe': {
          const { data: { poolType, amount, player, shop } } = apiResponse
          return modalSubmit.editReply({
            components: [wrapTextInContainer(`## 建設成功\n你投入了 ${amount} HZC 給${autoSpacing(shop.name)}的「${REWARD_POOL_TYPES[poolType].name}」\n目前總額：${shop[REWARD_POOL_TYPES[poolType].poolField]} HZC\n目前數值：${shop[REWARD_POOL_TYPES[poolType].valueField]}`)],
            flags: MessageFlags.IsComponentsV2
          })
        }
        case 'event-fund':
          const { data: { skill, acceptedAmount, triggered, player, shop } } = apiResponse
          return modalSubmit.editReply({
            components: [wrapTextInContainer(`## 集資成功\n你投入了 ${acceptedAmount} HZC 給${autoSpacing(shop.name)}的「${skill.name}」\n${triggered ? '你還成功觸發了此項加成！其他集資已暫時鎖定，此加成將於本日結算時套用' : ''}`)],
            flags: MessageFlags.IsComponentsV2
          })
      }
    }

    switch (apiResponse.error.code) {
      case 'INSUFFICIENT_FUNDS':
        return modalSubmit.editReply({
          components: [getErrorContainer(`你的餘額不足以讓你${translate[category]} ${amount} HZC，請先多打幾天工累積資產，或是貢獻少一點的份量`)]
        })
      case 'PLAYER_HOSPITALIZED':
        return modalSubmit.editReply({
          components: [getErrorContainer(`你正在住院中，病情嚴重無法聯絡店長，請等出院後再聯絡店長討論${translate[category]}事宜`)]
        })
      case 'VALIDATION_ERROR':
        return modalSubmit.editReply({
          components: [getErrorContainer(apiResponse.error.message)]
        })
      default:
        console.error(apiResponse.error)
        return modalSubmit.editReply({
          components: [getErrorContainer('遊戲好像出了一點問題，請聯絡 HiZollo 女僕街管理員，或再試一次')]
        })
    }
  }
}

function buildStatusQuoComponent(category, type, cafe) {
  switch (category) {
    case 'upgrade-cafe':
      return new ContainerBuilder()
        .setAccentColor(0xffb6c1)
        .addTextDisplayComponents(textDisplay => textDisplay.setContent('## 建設咖啡廳'))
        .addSeparatorComponents(separator => separator.setDivider(false))
        .addTextDisplayComponents(textDisplay => textDisplay.setContent(`目前${REWARD_POOL_TYPES[REWARD_POOL_IDS[type]].name}：${cafe[type]}\n目前投入金額：${cafe[REWARD_POOL_TYPES[REWARD_POOL_IDS[type]].poolField]} HZC`))
        .addSeparatorComponents(separator => separator.setDivider(false))
        .addActionRowComponents(actionRow =>
          actionRow.setComponents(
            new ButtonBuilder().setCustomId('pool').setLabel('投入金額').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('cancel').setLabel('取消').setStyle(ButtonStyle.Danger)
          )
        )

    case 'event-fund':
      return new ContainerBuilder()
        .setAccentColor(0xffb6c1)
        .addTextDisplayComponents(textDisplay => textDisplay.setContent('## 集資加成'))
        .addSeparatorComponents(separator => separator.setDivider(false))
        .addTextDisplayComponents(textDisplay => textDisplay.setContent(`目前${SPECIAL_SKILLS[SPECIAL_SKILL_IDS[type]].name}投入金額：${cafe[SPECIAL_SKILLS[SPECIAL_SKILL_IDS[type]].poolField]} HZC`))
        .addSeparatorComponents(separator => separator.setDivider(false))
        .addActionRowComponents(actionRow =>
          actionRow.setComponents(
            new ButtonBuilder().setCustomId('pool').setLabel('投入金額').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('cancel').setLabel('取消').setStyle(ButtonStyle.Danger)
          )
        )
  }
}
