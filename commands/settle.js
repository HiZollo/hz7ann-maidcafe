const { MessageFlags } = require('discord.js')
const { getPreviousTaipeiDateKey } = require('../game/time')
const { getErrorContainer } = require('../utils/getErrorContainer')

module.exports = {
  type: 'CHAT_INPUT',
  name: 'settle',
  description: '手動進行一天的結算',
  options: [{
    type: 'STRING',
    name: 'date-key',
    description: '結算日期',
    required: false
  }],
  devOnly: true,
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()

    const dateKey = interaction.options.getString('date-key') ?? getPreviousTaipeiDateKey()

    const apiResponse = await interaction.client.gm.controller.settleDay({ dateKey })

    if (!apiResponse.ok) {
      console.error(apiResponse.error)
      return interaction.editReply({
        components: [getErrorContainer(apiResponse.error.message)],
        flags: MessageFlags.IsComponentsV2
      })
    }

    interaction.editReply(`${dateKey} 結算完成`)
    interaction.client.broadcast.settlement(apiResponse.data)
    interaction.client.broadcast.hospitalizedBill(apiResponse.data)

  }
}
