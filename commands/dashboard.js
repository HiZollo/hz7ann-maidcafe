module.exports = {
  type: 'CHAT_INPUT',
  name: 'dashboard',
  description: '打開個人中心面板',
  async execute(interaction) {
    interaction.client.buttons.get('start').execute(interaction)
  }
}
