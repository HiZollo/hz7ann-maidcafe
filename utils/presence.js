const { ActivityType } = require('discord.js'); // Use ActivityType.Watching for v14+

function setEventActivity(client) {
  function getTaipeiMidnightTimestamp(dateStr) {
    const now = new Date()
    const targetStr = dateStr || new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now)

    return new Date(`${targetStr}T00:00:00+08:00`).getTime()
  }

  const MS_PER_DAY = 1000 * 60 * 60 * 24

  const startMs = getTaipeiMidnightTimestamp('2026-07-06')
  const endMs = getTaipeiMidnightTimestamp('2026-08-02')
  const nowMs = getTaipeiMidnightTimestamp()

  const daytotal = Math.round((endMs - startMs) / MS_PER_DAY) + 1
  const dayacc = Math.floor((nowMs - startMs) / MS_PER_DAY) + 1
  const dayleft = Math.max(0, Math.ceil((endMs - nowMs) / MS_PER_DAY)) + 1

  client.user.setActivity(`女僕街營運第 ${dayacc}/${daytotal} 天${dayleft < 10 ? `｜剩下 ${dayleft} 天` : ''}`, {
    type: ActivityType.Watching
  })
}

module.exports = { setEventActivity }
