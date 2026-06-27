module.exports = {
  name: 'profile',
  description: '查看自己的個人資料',
  async execute(interaction) {
    interaction.client.commands.get('profile').execute(interaction)
  }
}
