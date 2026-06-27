const { ContainerBuilder } = require("discord.js");

function getErrorContainer(message) {
  return new ContainerBuilder()
    .setAccentColor(0xff3333)
    .addTextDisplayComponents(textDisplay => 
      textDisplay.setContent(`## 錯誤訊息\n${message}`)
    )
}

module.exports = { getErrorContainer };