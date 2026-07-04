const Squares = {
  RED   : "🟥",
  ORANGE: "🟧",
  YELLOW: "🟨",
  GREEN : "🟩",
  WHITE : "⬜",
  BLACK : "⬛",
};

function makeProgressBar({ current, target, length, color }) {
  length ??= 8;
  color ??= "WHITE";

  const coloredSquare = Squares[color] ?? Squares.WHITE;
  const percentage = Math.min(current / target, 1);
  const filledLength = Math.round(percentage * length);
  const emptyLength = length - filledLength;
  const bar = coloredSquare.repeat(filledLength) + Squares.BLACK.repeat(emptyLength);
  return `\`${bar}\` **${(percentage * 100).toFixed(0)}%** (${current}/${target})`;
}

module.exports = { makeProgressBar };