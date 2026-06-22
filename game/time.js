const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000

function toDate(value = new Date()) {
  return value instanceof Date ? value : new Date(value)
}

function getTaipeiDateKey(value = new Date()) {
  const taipeiDate = new Date(toDate(value).getTime() + TAIPEI_OFFSET_MS)
  return taipeiDate.toISOString().slice(0, 10)
}

function addTaipeiDays(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const shiftedDate = new Date(Date.UTC(year, month - 1, day + days))
  return shiftedDate.toISOString().slice(0, 10)
}

function startOfTaipeiDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day) - TAIPEI_OFFSET_MS)
}

function getPreviousTaipeiDateKey(value = new Date()) {
  return addTaipeiDays(getTaipeiDateKey(value), -1)
}

function getHospitalReleaseTime(settlementDateKey) {
  return startOfTaipeiDate(addTaipeiDays(settlementDateKey, 1 + 3))
}

module.exports = {
  addTaipeiDays,
  getHospitalReleaseTime,
  getPreviousTaipeiDateKey,
  getTaipeiDateKey,
  startOfTaipeiDate,
  toDate
}
