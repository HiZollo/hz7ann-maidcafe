module.exports = {
  type: 'CHAT_INPUT',
  name: 'store',
  description: '逛逛商店街',
  async execute(interaction) {
    interaction.client.buttons.get('store').execute(interaction)
  }
}

