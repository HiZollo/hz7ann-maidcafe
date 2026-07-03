module.exports = {
  name: 'quest',
  description: '查看女僕今日的任務清單',
  async execute(interaction) {
    interaction.client.commands.get('quest').execute(interaction)
  }
}
