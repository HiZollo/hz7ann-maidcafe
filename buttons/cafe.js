module.exports = {
  name: 'cafe',
  description: '查看所屬咖啡廳的營業狀況',
  async execute(interaction) {
    interaction.client.commands.get('cafe').execute(interaction)
  }
}
