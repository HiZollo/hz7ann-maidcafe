const { Cron } = require('croner')
const util = require('node:util')
const { GAME_CONSTANTS } = require('../game/constants')
const { getPreviousTaipeiDateKey } = require('../game/time')

function dirError(input) {
  return console.error(util.inspect(JSON.parse(r), {
    depth: null, 
    color: true,
    compact: false
  }))
}

function initSettlementCron(client) {
  console.log(GAME_CONSTANTS.timeZone)
  return new Cron('0 0 0 * * *', { timezone: GAME_CONSTANTS.timeZone }, async () => {
    console.log('[Cron] Settlement start......')

    try {
      const apiResponse = await client.gm.controller.settleDay()

      if (!apiResponse.ok) {
        console.error('[Cron] Settlement failed')
        dirError(apiResponse.error)
        return
      }

      console.log(`[Cron] Settlement done. Datekey: ${apiResponse.data.dateKey}`)

      client.broadcast.settlement(apiResponse.data)
      client.broadcast.hospitalizedBill(apiResponse.data)

    } catch (error) {
      console.error('[Cron] Error during settlement')
      dirError(error)
    }
  })
}

module.exports = { initSettlementCron }
