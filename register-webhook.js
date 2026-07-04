const { REST, Routes } = require('discord.js')
require('dotenv/config')

;(async () => {
  if (!process.env.TOKEN) {
    console.error("Please configure your bot token in .env before registering webhook")
    process.exit(1)
  }

  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN)
  const channelId = process.argv[2]

  if (!channelId) {
    console.error("Please provide the id of target channel")
    process.exit(1)
  }

  const name = process.argv[3] ?? "HiZollo 女僕街廣播"

  try {
    const res = await rest.post(Routes.channelWebhooks(channelId), {
      body: { name }
    })

    console.log(`Name: ${res.name}`)
    console.log(`ID: ${res.id}`)
    console.log(`TOKEN: ${res.token}`)
    console.log(`URL: https://discord.com/api/webhooks/${res.id}/${res.token}`)
  } catch(err) {
    console.error(err)
    process.exit(1)
  }

})()
