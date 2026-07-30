const { Client, Collection, EmbedBuilder, MessageFlags, GatewayIntentBits, ButtonInteraction, WebhookClient } = require('discord.js')
const { readdirSync } = require('fs')
const { PrismaClient } = require('./generated/prisma/client.js')
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')
const { MaidCafeGM } = require('./game/maid-cafe-gm.js')
const { initSettlementCron } = require('./utils/settlement-cron')
const { setEventActivity } = require('./utils/presence')
const { CHANT_LIST } = require('./game/constants.js')
require('dotenv').config()

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent
  ],
  allowedMentions: { parse: [] }
})

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
})
client.db = new PrismaClient({
  adapter: adapter,
  log: ['query', 'info', 'warn', 'error'],
  errorFormat: 'pretty',
})

client.buttons = new Collection()
client.commands = new Collection()
client.broadcast = require('./utils/broadcast.js')

client.gm = new MaidCafeGM(client.db)

function loadCommands(manager, dir = './commands') {
  const commandFiles = readdirSync(dir).filter(file => file.endsWith('.js'))

  for (const file of commandFiles) {
    const command = require(`${dir}/${file}`)
    manager.set(command.name, command)
  }
}

loadCommands(client.buttons, "./buttons")
loadCommands(client.commands)

client.on('clientReady', async () => {
  await client.gm.initializeGame()
  client.settlementCron = initSettlementCron(client)
  setEventActivity(client)
  console.log(`${client.user.tag} 已登入！`)
})

const allowedChannels = ["572733182412193794", "784971366675775539", "1244596817174462564"];

client.on('messageCreate', async message => {
  if (message.author.bot) return;
  if (!allowedChannels.includes(message.channel.id) && !allowedChannels.includes(message.channel.parentId)) return;
  
  client.gm.progressQuest({ playerId: message.author.id, questId: "send_messages" });
  
  const matchingChant = Object.entries(CHANT_LIST).find(([k, v]) => v.chants.includes(message.content));
  if (matchingChant) {
    client.gm.progressQuest({ playerId: message.author.id, questId: `chant-${matchingChant[0]}` });
  }
});

client.on('interactionCreate', interaction => {
  if (interaction.isCommand()) return commandHandler(interaction)
  if (interaction.isButton()) return buttonHandler(interaction)
})

function commandHandler(interaction) {
  const { commandName } = interaction
  const command = client.commands.get(commandName)

  if (!command) interaction.reply({
    content: '找不到指令',
    flags: MessageFlags.Ephemeral
  })

  if (command.devOnly && interaction.guild.id !== process.env.DEV_GUILD_ID) {
    const errorEmbed = new EmbedBuilder()
      .setDescription('這裡無法使用這個指令。')
      .setColor(0xff0000)

    return interaction.reply({
      embeds: [errorEmbed],
      flags: MessageFlags.Ephemeral
    })
  }

  command.execute(interaction).catch(onError)
}

/**
 * 
 * @param {ButtonInteraction} interaction 
 */
function buttonHandler(interaction) {
  const [identifier, commandName, ...args] = interaction.customId.split("_")
  if (identifier !== "game") return;
  if (!commandName) {
    return interaction.reply("這個按鈕指令沒有名字")
  }

  const button = client.buttons.get(commandName)
  if (!button) {
    return interaction.reply("這個按鈕指令不存在")
  }

  button.execute(interaction, args).catch(onError)
}

function onError(err) {
  console.error(err)
}

client.on('error', onError)
process.on('uncaughtException', onError)

client.login(process.env.TOKEN)
