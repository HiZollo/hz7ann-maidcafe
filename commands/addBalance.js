const { ContainerBuilder, ButtonBuilder, ButtonStyle, SeparatorSpacingSize, MessageFlags, ChatInputCommandInteraction } = require("discord.js")
const { GAME_CONSTANTS } = require('../game/constants')
const { SHOP_ITEMS } = require('../game/catalog/items')
const { getErrorContainer } = require('../utils/getErrorContainer')
const { commandMentions } = require('../utils/commandMentions')
const { toDate } = require('../game/time')
const { makeProgressBar } = require("../utils/makeProgressBar")

module.exports = {
  type: 'CHAT_INPUT',
  name: 'add-balance',
  description: '設定女僕的錢包餘額',
  devOnly: true,
  options: [{
    type: 'USER',
    name: '玩家',
    description: '要設定的玩家',
    required: true
  }],

  /**
   * @param {ChatInputCommandInteraction} interaction 
   */
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()
    const user = interaction.options?.getUser?.('玩家');

    if (!user) {
      return interaction.editReply({
        components: [getErrorContainer("你未指定玩家")],
        flags: MessageFlags.IsComponentsV2
      });
    }

    const apiPlayer = await interaction.client.gm.controller.getPlayer(user.id)
    if (!apiPlayer.ok) {
      return interaction.editReply("錯誤：該玩家尚未註冊");
    }

    const message = await interaction.editReply(`<@${user.id}> 目前的餘額為 ${apiPlayer.data.hzcBalance}，請直接輸入你想增加（或減少）的餘額`);
    const amount = await message.channel.awaitMessages({
      filter: msg => msg.author.id === interaction.user.id,
      idle: 67_000,
      max: 1,
    }).then(msgs => {
      const msg = msgs.first();
      msg.delete().catch(() => {});
      return parseInt(msg.content);
    })
    .catch(console.error);

    if (amount == null) {
      return interaction.channel.send("錯誤：接收器因閒置或出錯而關閉");
    }

    console.log(amount);
    const apiResponse = await interaction.client.gm.controller.addPlayerBalance({ playerId: user.id, amount })
    if (!apiResponse.ok) {
      console.log(apiResponse.error);
      return interaction.editReply(`錯誤：${apiResponse.error.message}`);
    }

    await interaction.editReply(`修改成功，<@${user.id}> 目前餘額為 ${apiResponse.data.hzcBalance}`);
  }
}
