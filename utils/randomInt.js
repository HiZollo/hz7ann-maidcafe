function randomInt(min, max) {
  return min + ~~(Math.random() * (max - min + 1));
}

module.exports = { randomInt };