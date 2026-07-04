const { ContainerBuilder, ButtonBuilder, ButtonStyle, SeparatorSpacingSize, MessageFlags } = require("discord.js")
const { DEFAULT_SHOPS, GAME_CONSTANTS } = require('../game/constants')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { commandMentions } = require('../utils/commandMentions')
const { calculateRawPower, calculateActualPower } = require('../game/services/helpers')
const { getTaipeiDateKey } = require('../game/time')

module.exports = {
  type: 'CHAT_INPUT',
  name: 'cafe',
  description: '查看咖啡廳的營業狀況',
  options: [{
    type: 'INTEGER',
    name: '咖啡廳名稱',
    description: '要查看營業狀況的咖啡廳名稱（無則為自己的所屬店家）',
    required: false,
    choices: DEFAULT_SHOPS.map(({ id, name }) => ({ name, value: id }))
  }],
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()
    const apiPlayer = await interaction.client.gm.controller.getPlayer(interaction.user.id)

    if (!apiPlayer.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`你尚未註冊，請使用 ${commandMentions.welcome} 來成為 HiZollo 女僕街的一員！`)],
        flags: MessageFlags.IsComponentsV2
      })
    } 

    const player = apiPlayer.data
    const cafeId = interaction.options?.getInteger?.('咖啡廳名稱') ?? player.shopId

    const currentDateKey = getTaipeiDateKey()
    const apiCafe = await interaction.client.gm.controller.getShop(cafeId, {
      include: {
        players: {
          include: {
            dailyStates: {
              where: { dateKey: currentDateKey }
            }
          }
        }, 
        snapshots: {
          orderBy: { dateKey: 'desc' },
          take: 10
        }
      }
    })

    if (!apiCafe.ok) {
      return interaction.editReply({
        components: [getErrorContainer(`找不到編號為 ${cafeId} 的店家`)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    cafe = apiCafe.data

    const checkedInPlayers = cafe.players.filter(player => player.dailyStates?.[0]?.checkedIn)
    const totalActualPower = checkedInPlayers.reduce((acc, now) => {
      const rawPower = calculateRawPower(now.dailyStates[0])
      const fatigueFactor = now.dailyStates[0].ignoresFatigue
        ? 1
        : Math.max(0, 1 - now.fatigue / 100)
      const actualPower = calculateActualPower(rawPower, fatigueFactor)
      return acc + actualPower
    }, 0)

    let playerText = `在店女僕數量：${cafe.players.length} 人\n` +
      `出勤女僕數量：${checkedInPlayers.length} 人\n` +
      `今日人力值：${totalActualPower}`

    const attrText =
    `品牌吸引力：${cafe.attraction.toFixed(4)}（累計 ${Math.round(cafe.attractionRewardPool)} HZC）\n` +
    `員工利用率：${cafe.utility.toFixed(4)}（累計 ${Math.round(cafe.utilityRewardPool)} HZC）\n` +
    `平均消費：${cafe.averageSpend} HZC`

    let activeSkillText = '⚪ 目前無啟動技能（募資中）'
    if (cafe.activeSpecialSkill !== 'NONE') {
      const skillNames = {
        EVENT: '推出新活動',
        NEW_MENU: '推出新菜單',
        NEW_UNIFORM: '推出新制服'
      }
      activeSkillText = `🟢 已觸發：${skillNames[cafe.activeSpecialSkill] || cafe.activeSpecialSkil}`
    }

    const skillProgressText =
      `舉辦活動：\n${makeProgressBar(cafe.eventSkillPool, 5000)}\n` +
      `設計新菜單：\n${makeProgressBar(cafe.menuSkillPool, 7500)}\n` +
      `訂製新制服：\n${makeProgressBar(cafe.uniformSkillPool, 10000)}\n\n` +
      `狀態：\n${activeSkillText}`

    const allowTransfer = !(await interaction.client.gm.getConfig()).transferBanned && player.shopId !== cafeId && !(await interaction.client.gm.isPlayerCheckedIn(player))

    const cafeDataContainer = new ContainerBuilder()
      .setAccentColor(0xffb6c1)
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`## 店鋪資訊：${cafe.name}`)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(playerText)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 屬性加成`)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(attrText)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(`### 特殊活動`)
      )
      .addTextDisplayComponents(textDisplay =>
        textDisplay.setContent(skillProgressText)
      )
      .addSeparatorComponents(separator => separator)
      .addActionRowComponents(actionRow =>
        actionRow.setComponents(
          new ButtonBuilder().setCustomId(`game_pool_upgrade-cafe_${cafeId}_attraction`).setLabel('提升店鋪吸引力').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`game_pool_upgrade-cafe_${cafeId}_utility`).setLabel('提升員工利用率').setStyle(ButtonStyle.Success)
        )
      )
      .addActionRowComponents(actionRow =>
        actionRow.setComponents(
          new ButtonBuilder().setCustomId(`game_pool_event-fund_${cafeId}_event`).setLabel('新活動').setStyle(ButtonStyle.Primary).setDisabled(cafe.activeSpecialSkill !== 'NONE'),
          new ButtonBuilder().setCustomId(`game_pool_event-fund_${cafeId}_newMenu`).setLabel('新菜單').setStyle(ButtonStyle.Primary).setDisabled(cafe.activeSpecialSkill !== 'NONE'),
          new ButtonBuilder().setCustomId(`game_pool_event-fund_${cafeId}_newUniform`).setLabel('新制服').setStyle(ButtonStyle.Primary).setDisabled(cafe.activeSpecialSkill !== 'NONE'),
          new ButtonBuilder().setCustomId(`game_transfer_${cafeId}`).setLabel('轉生至此店').setStyle(ButtonStyle.Danger).setDisabled(!allowTransfer)
        )
      )

    interaction.editReply({
      components: [cafeDataContainer],
      flags: MessageFlags.IsComponentsV2
    })


  }
}

function makeProgressBar(current, target, length = 8) {
  const percentage = Math.min(current / target, 1);
  const filledLength = Math.round(percentage * length);
  const emptyLength = length - filledLength;
  const bar = '⬜'.repeat(filledLength) + '⬛'.repeat(emptyLength);
  return `\`${bar}\` **${(percentage * 100).toFixed(0)}%** (${current}/${target})`;
}
