const { ChatInputCommandInteraction, MessageFlags, ContainerBuilder, ButtonStyle, ComponentType, SeparatorSpacingSize } = require("discord.js");
const { CHANT_LIST } = require("../game/constants");
const { ActionRowBuilder } = require("@discordjs/builders");
const { ButtonBuilder } = require("@discordjs/builders");
const { getErrorContainer } = require("../utils/getErrorContainer");
const { wrapTextInContainer } = require("../utils/wrapTextInContainer");

module.exports = {
  type: 'CHAT_INPUT',
  name: 'handbook',
  description: '查看員工手冊',
  /**
   * 
   * @param {ChatInputCommandInteraction} interaction 
   */
  async execute(interaction) {
    if (!interaction.deferred) await interaction.deferReply()
    
    const pages = Object.values(CHANT_LIST);
    const pageCount = pages.length;
    let currentPage = 0;

    do {
      const message = await interaction.editReply({
        components: [getHandbook(pages[currentPage], currentPage, pageCount)],
        flags: MessageFlags.IsComponentsV2
      });

      const collected = await message.awaitMessageComponent({
        filter: async (int) => {
          if (int.user.id !== interaction.user.id) return false;
          await int.deferUpdate();
          return true;
        },
        time: 67_000,
        componentType: ComponentType.Button
      }).then(button => button.customId.substring("handbook_".length))
      .catch(console.log);

      switch (collected) {
        case "home": {
          currentPage = 0;
        } break;
        case "prev": {
          currentPage = Math.max(0, currentPage - 1);
        } break;
        case "exit": {
          return message.edit({ components: [wrapTextInContainer("## 員工手冊\n已經將你的員工手冊闔上")] });
        } break;
        case "next": {
          currentPage = Math.min(currentPage + 1, pageCount - 1);
        } break;
        case "last": {
          currentPage = pageCount - 1;
        } break;
        default: {
          return message.edit({ components: [getErrorContainer("員工手冊因為閒置過久而自動闔上")] });
        } break;
      }
    } while (true);
  }
}

function getHandbook(page, current, total) {
  const content = page.chants.map((c, i) => `${i+1}. ${c}`).join("\n");
  const buttons = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder().setCustomId("handbook_home").setEmoji({ id: "880448441623380048" }).setStyle(ButtonStyle.Primary).setDisabled(current === 0),
      new ButtonBuilder().setCustomId("handbook_prev").setEmoji({ id: "880450475265261589" }).setStyle(ButtonStyle.Primary).setDisabled(current === 0),
      new ButtonBuilder().setCustomId("handbook_exit").setEmoji({ id: "880450475193946162" }).setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("handbook_next").setEmoji({ id: "880450475202314300" }).setStyle(ButtonStyle.Primary).setDisabled(current === total - 1),
      new ButtonBuilder().setCustomId("handbook_last").setEmoji({ id: "880450475156176906" }).setStyle(ButtonStyle.Primary).setDisabled(current === total - 1),
    );

  return new ContainerBuilder()
    .setAccentColor(0xffb6c1)
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(`## 員工手冊 - ${page.name}`))
    .addSeparatorComponents(separator => separator.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(textDisplay => textDisplay.setContent(content))
    .addActionRowComponents(buttons);
}