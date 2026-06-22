const Big = require('big.js')
const { GAME_CONSTANTS } = require('./constants')

function roundTo(value, decimals = 4) {
  if (value === null || value === undefined) return 0;
  return new Big(value).round(decimals, Big.roundHalfUp).toNumber();
}

function standardNormal(random = Math.random) {
  let uniformOne = 0
  let uniformTwo = 0

  while (uniformOne === 0) uniformOne = random()
  while (uniformTwo === 0) uniformTwo = random()

  return Math.sqrt(-2 * Math.log(uniformOne)) * Math.cos(2 * Math.PI * uniformTwo)
}

function simulateCustomerFlow(expectedCustomers, options = {}) {
  const random = options.random ?? Math.random
  const steps = options.steps ?? GAME_CONSTANTS.settlement.steps
  const timeStep = 1 / steps
  const kappa = options.kappa ?? GAME_CONSTANTS.settlement.kappa
  const sigma = options.sigma ?? GAME_CONSTANTS.settlement.sigma
  let lambda = Math.max(expectedCustomers, 0)
  let customers = 0

  for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
    lambda = Math.max(lambda, 0)
    customers += lambda * timeStep

    const drift = kappa * (expectedCustomers - lambda) * timeStep
    const diffusion = sigma * Math.sqrt(lambda) * Math.sqrt(timeStep) * standardNormal(random)
    lambda = Math.max(lambda + drift + diffusion, 0)
  }

  return customers
}

function roundMoney(value) {
  return Math.round(value)
}

function clampFatigue(value) {
  const rounded = roundTo(value, 4)
  return Math.max(0, Math.min(rounded, GAME_CONSTANTS.fatigue.criticalThreshold))
}

module.exports = { roundTo,  clampFatigue, roundMoney, simulateCustomerFlow, standardNormal }
