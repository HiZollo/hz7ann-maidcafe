const { ContainerBuilder, ButtonBuilder, ButtonStyle, SeparatorSpacingSize, MessageFlags } = require("discord.js")
const { GAME_CONSTANTS } = require('../game/constants')
const { SHOP_ITEMS } = require('../game/catalog/items')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { commandMentions } = require('../utils/commandMentions')
const { toDate } = require('../game/time')
const { makeProgressBar } = require("../utils/makeProgressBar")

const SPECIAL_PLAYERS = {
  '475958550699442176': {
    role: '地下偶像',
    player: {
      id: '475958550699442176',
      username: 'AC',
      fatigue: 0,
      basePowerOffset: 0,
      questPowerOffset: 0,
      hospitalizedUntil: null,
      hzcBalance: 1200000,
      shop: { name: '栞 𝐂𝐚𝐟𝐞&𝐁𝐚𝐫' }
    }
  },
  '561827583386451969': {
    role: '地下偶像',
    player: {
      id: '561827583386451969',
      username: 'kyometori',
      fatigue: 0,
      basePowerOffset: 0,
      questPowerOffset: 0,
      hospitalizedUntil: null,
      hzcBalance: 627430,
      shop: { name: '栞 𝐂𝐚𝐟𝐞&𝐁𝐚𝐫' }
    }
  }, 
  '542962924897959938': {
    role: '工程師',
    player: {
      id: '542962924897959938',
      username: 'Zollo',
      fatigue: 99,
      basePowerOffset: 0,
      questPowerOffset: 0,
      hospitalizedUntil: null,
      hzcBalance: 9007199254740991,
      shop: { name: 'HiZollo 女僕咖啡館' }
    }
  }
}

const BOT_PLAYER = {
  role: '掃地機器人',
  player: {
    fatigue: 0.0,
    basePowerOffset: 0,
    questPowerOffset: 0,
    hospitalizedUntil: null,
    hzcBalance: 0,
    shop: { name: 'HiZollo 女僕咖啡館' }
  }
}

const EVENT_BOT_PLAYER = {
  role: 'HiZollo 女僕街管理員',
  player: {
    fatigue: 0.0,
    basePowerOffset: 0,
    questPowerOffset: 0,
    hospitalizedUntil: null,
    hzcBalance: 0,
    shop: { name: 'HiZollo 女僕街' }
  }
}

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

    if (user.id === interaction.client.user.id) {
      const { role, player } = EVENT_BOT_PLAYER
      return interaction.editReply({
        components: [getProfileContainer(user, { id: user.id, username: user.username, ...player }, null, role)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    if (user.bot) {
      const { role, player } = BOT_PLAYER
      return interaction.editReply({
        components: [getProfileContainer(user, { id: user.id, username: user.username, ...player }, null, role)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    if (SPECIAL_PLAYERS[user.id]) {
      const { role, player } = SPECIAL_PLAYERS[user.id]
      return interaction.editReply({
        components: [getProfileContainer(user, player, null, role)],
        flags: MessageFlags.IsComponentsV2
      })
    }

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

    interaction.editReply({
      components: [getProfileContainer(user, player, dailyState)],
      flags: MessageFlags.IsComponentsV2
    })
  }
}

function getProfileContainer(user, player, dailyState, role = '女僕') {
    const isHospitalized = player.hospitalizedUntil && toDate() < new Date(player.hospitalizedUntil)

    let accentColor = 0xffb6c1
    let barColor = "GREEN"

    if (isHospitalized) {
      accentColor = 0xff0000
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.criticalThreshold) {
      accentColor = 0x8b0000
      barColor = "RED"
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.warningThreshold) {
      accentColor = 0xffa500
      barColor = "ORANGE"
    } else if (player.fatigue >= GAME_CONSTANTS.fatigue.criticalThreshold / 2) {
      accentColor = 0xffff00
      barColor = "YELLOW"
    }

    const fatigueBar = makeProgressBar({ current: player.fatigue, target: GAME_CONSTANTS.fatigue.criticalThreshold, length: 10, color: barColor })
    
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
        section.addTextDisplayComponents(textDisplay => textDisplay.setContent(`- 職業：${role}\n- 隸屬店鋪：${player.shop.name}\n- 資金餘額：${player.hzcBalance} HZC\n- 當前疲勞：${fatigueBar}\n- 今日狀態：${statusText}`))
          .setThumbnailAccessory(thumbnail => thumbnail.setDescription(`${user.username} 的頭像`).setURL(user.displayAvatarURL({ extension: 'png', size: 4096 })))
      )
      .addSeparatorComponents(separator => separator.setSpacing(SeparatorSpacingSize.Large))
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 基礎人力加成\n- 基礎人力加成：${player.basePowerOffset.toFixed(4)}\n- 任務人力加成：${player.questPowerOffset.toFixed(4)}`)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 今日加成\n- 能量飲料：${SHOP_ITEMS[dailyState?.energyDrinkUsed]?.name || '無'}\n- 休閒活動：${SHOP_ITEMS[dailyState?.relaxationUsed]?.name || '無'}`)
      )

    const quests = dailyState?.quests || []
    
    if (quests.length) {
      const completedQuests = quests.filter(q => q.completed)
      const unclaimedQuests = quests.filter(q => q.completed && !q.claimed)
      const questBar = quests.map(q => q.claimed ? "🟢" : q.completed ? "🟡" : "⚪").join("");

      let content = `- 今日任務：${questBar}（${completedQuests.length}/${quests.length} 已完成）`;
      if (unclaimedQuests.length) {
        content += "\n    - 你還有任務獎勵尚未領取，快點擊旁邊的按鈕查看！"
      }
      playerDataContainer.addSeparatorComponents(separator => separator.setSpacing(SeparatorSpacingSize.Large))
      .addSectionComponents(section =>
        section.addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
          .setButtonAccessory(button =>
            button.setCustomId('game_quest').setLabel('檢視任務進度').setStyle(ButtonStyle.Primary)
          )
      )
    }

  return playerDataContainer
}
