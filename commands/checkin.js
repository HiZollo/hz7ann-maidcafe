module.exports = {
  type: 'CHAT_INPUT',
  name: 'checkin',
  description: '簽到並加入今日的打工行列',
  async execute(interaction) {
    interaction.client.buttons.get('checkin').execute(interaction)
  }
}
