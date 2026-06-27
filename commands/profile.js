const { ContainerBuilder, ButtonBuilder, ButtonStyle, SeparatorSpacingSize, MessageFlags } = require("discord.js")
const { GAME_CONSTANTS } = require('../game/constants')
const { getTaipeiDateKey } = require('../game/time')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { commandMentions } = require('../utils/commandMentions')

module.exports = {
  type: 'CHAT_INPUT',
  name: 'profile',
  description: '查看女僕們的個人資料',
  options: [{
    type: 'USER',
    name: '女僕',
    description: '要查看資料的女僕（無則為自己）',
    required: false
  }],
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()
    const user = interaction.options?.getUser?.('女僕') ?? interaction.user

    const apiPlayer = await interaction.client.gm.controller.getPlayer(user.id)

    if (!apiPlayer.ok) {
      if (user.id === interaction.user.id) {
        return interaction.editReply({
          components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
          flags: MessageFlags.IsComponentsV2
        })
      } 

      return interaction.editReply({
        components: [getErrorContainer(`${user} 尚未註冊，快通知他使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const player = apiPlayer.data
    const apiResponse = await interaction.client.gm.controller.getDailyState(player.id)

    if (!apiResponse.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`查詢用戶資料時出了一點問題`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    const { dailyState } = apiResponse.data
    const isHospitalized = player.hospitalizedUntil && now < new Date(player.hospitalizedUntil)

    let accentColor = 0xffb6c1
    let fatigueEmoji = '🟩'

    if (isHospitalized) {
      accentColor = 0xff0000
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.criticalThreshold) {
      accentColor = 0x8b0000
      fatigueEmoji = '🟥'
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.warningThreshold) {
      accentColor = 0xffa500
      fatigueEmoji = '🟧'
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.criticalThreshold / 2) {
      accentColor = 0xffff00
      fatigueEmoji = '🟨'
    }

    const filledBlocks = Math.min(10, Math.max(0, Math.round(player.fatigue / 10)))
    const emptyBlocks = 10 - filledBlocks
    const fatigueBar = fatigueEmoji.repeat(filledBlocks) + '⬛'.repeat(emptyBlocks)

    if (isHospitalized) {
      statusText = `醫院休養中，預計 <t:${~~(player.hospitalizedUntil.getTime()/1000)}:f> 出院`
    } else if (dailyState?.checkedIn) {
      statusText = `已簽到出勤（基礎人力值：\`${dailyState.basePower.toFixed(4)}\`）`
    } else {
      statusText = '尚未排班'
    }


    const playerDataContainer = new ContainerBuilder()
      .setAccentColor(accentColor)
      .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## ${player.username} 的女僕身份證`))
      .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
      .addSectionComponents(section =>
        section.addTextDisplayComponents(textDisplay => textDisplay.setContent(`- 隸屬店鋪：${player.shop.name}\n- 資金餘額：${player.hzcBalance} HZC\n- 當前疲勞：\`${fatigueBar}\` ${player.fatigue.toFixed(1)}/100\n- 今日狀態：${statusText}`))
          .setThumbnailAccessory(thumbnail => thumbnail.setDescription(`${user.username} 的頭像`).setURL(user.displayAvatarURL({ extension: 'png', size: 4096 })))
      )
      .addSeparatorComponents(separator => separator.setSpacing(SeparatorSpacingSize.Large))
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 基礎人力加成\n- 基礎人力加成：${player.basePowerOffset.toFixed(4)}\n- 任務人力加成：${player.questPowerOffset.toFixed(4)}`)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 今日加成\n- 能量飲料：${dailyState?.energyDrinkUsed || '無'}\n- 舒壓商品：${dailyState?.relaxationUsed || '無'}`)
      )

    const quests = dailyState?.quests || []
    
    if (quests.length) {
      const completedQuests = quests.filter(q => q.completed)
      const completedEmoji = '🟢'
      const uncompletedEmoji = '⚪'
      const questBar = completedEmoji.repeat(completedQuests.length) + uncompletedEmoji.repeat(quests.length - completedQuests.length)

      playerDataContainer.addSeparatorComponents(separator => separator.setSpacing(SeparatorSpacingSize.Large))
      .addSectionComponents(section =>
        section.addTextDisplayComponents(textDisplay => textDisplay.setContent(`- 今日任務：${questBar}（${completedQuests.length}/${quests.length} 已完成）`))
          .setButtonAccessory(button =>
            button.setCustomId('game_quest').setLabel('檢視任務進度').setStyle(ButtonStyle.Primary)
          )
      )
    }

    interaction.editReply({
      components: [playerDataContainer],
      flags: MessageFlags.IsComponentsV2
    })

    console.log(player)
  }
}
