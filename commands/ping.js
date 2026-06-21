module.exports = {
  type: 'CHAT_INPUT',
  name: 'ping',
  description: '看我壞了沒',
  async execute(interaction) {
    const response = await interaction.reply({ content: '🔄｜計算中......', withResponse: true })
    const ping = response.resource.message.createdTimestamp - interaction.createdTimestamp
    interaction.editReply(`ℹ️｜機器人延遲為 ${ping}ms，API 延遲為 ${interaction.client.ws.ping}ms`)
  }
}
