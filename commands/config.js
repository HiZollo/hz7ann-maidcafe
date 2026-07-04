const { MessageFlags } = require('discord.js')
const { getPreviousTaipeiDateKey } = require('../game/time')
const { getErrorContainer } = require('../utils/getErrorContainer')

module.exports = {
  type: 'CHAT_INPUT',
  name: 'config',
  description: 'config',
  options: [
    { type: 'BOOLEAN', name: 'reset'          , description: 'reset'         , required: false },
    { type: 'NUMBER' , name: 'k'              , description: 'k'             , required: false },
    { type: 'NUMBER' , name: 'alpha'          , description: 'alpha'         , required: false },
    { type: 'NUMBER' , name: 'beta'           , description: 'beta'          , required: false },
    { type: 'NUMBER' , name: 'c-total'        , description: 'cTotal'        , required: false },
    { type: 'BOOLEAN', name: 'transfer-banned', description: 'transferBanned', required: false },
  ],
  devOnly: true,
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply();

    const reset = interaction.options.getBoolean('reset') ?? undefined;
    if (reset) {
      const apiResponse = await interaction.client.gm.controller.resetConfig();
      if (!apiResponse.ok) {
        console.error(apiResponse.error);
        return interaction.editReply({
          components: [getErrorContainer(apiResponse.error.message)],
          flags: MessageFlags.IsComponentsV2
        });
      }
      return interaction.editReply("參數已重設，以下為目前參數：\n" + JSON.stringify(apiResponse.data));
    }

    const k = interaction.options.getNumber('k') ?? undefined;
    const alpha = interaction.options.getNumber('alpha') ?? undefined;
    const beta = interaction.options.getNumber('beta') ?? undefined;
    const cTotal = interaction.options.getNumber('c-total') ?? undefined;
    const transferBanned = interaction.options.getBoolean('transfer-banned') ?? undefined;

    if (k == null && alpha == null && beta == null && cTotal == null && transferBanned == null) {
      const apiResponse = await interaction.client.gm.controller.getConfig();
      if (!apiResponse.ok) {
        console.error(apiResponse.error);
        return interaction.editReply({
          components: [getErrorContainer(apiResponse.error.message)],
          flags: MessageFlags.IsComponentsV2
        });
      }
      return interaction.editReply("參數未更改，以下為目前參數：\n" + JSON.stringify(apiResponse.data));
    }

    const apiResponse = await interaction.client.gm.controller.updateConfig({ k, alpha, beta, cTotal, transferBanned });
    if (!apiResponse.ok) {
      console.error(apiResponse.error)
      return interaction.editReply({
        components: [getErrorContainer(apiResponse.error.message)],
        flags: MessageFlags.IsComponentsV2
      })
    }
    return interaction.editReply("參數已更新，以下為目前參數：\n" + JSON.stringify(apiResponse.data));
  }
}
