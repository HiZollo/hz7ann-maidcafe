const { ContainerBuilder } = require('discord.js')

function wrapTextInContainer(str) {
  return new ContainerBuilder()
    .setAccentColor(0xffaaaa)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(str)
    )
}

module.exports = { wrapTextInContainer }
