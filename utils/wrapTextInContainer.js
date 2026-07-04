const { ContainerBuilder } = require('discord.js')

function wrapTextInContainer(str) {
  return new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(str)
    )
}

module.exports = { wrapTextInContainer }
