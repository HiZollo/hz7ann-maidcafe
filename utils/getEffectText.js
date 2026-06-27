function getEffectText(effects) {
  let ret = '';
  if (effects.powerMultiplier)    ret += `- 今日人力值 x${effects.powerMultiplier}\n`;
  if (effects.ignoresFatigue)     ret += `- 今日忽略疲勞值影響\n`;
  if (effects.fatigueMultiplier)  ret += `- 結算疲勞值 x${effects.fatigueMultiplier}\n`;
  if (effects.basePowerOffset)    ret += `- 人力值 +${effects.basePowerOffset}\n`;
  if (effects.questPowerOffset)   ret += `- 任務人力值 +${effects.questPowerOffset}\n`;
  if (effects.fatigueDelta)       ret += `- 疲勞值 ${signed(effects.fatigueDelta)}\n`;
  return ret;
}

function signed(number) {
  return number >= 0 ? `+${number}` : `${number}`;
}

module.exports = { getEffectText };