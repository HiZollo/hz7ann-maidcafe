function preSpacing(text) {
  const first = text[0]
  return `${/\p{Script=Han}/u.test(first) ? '' : ' '}${text}`
}

function postSpacing(text) {
  const first = text[text.length - 1]
  return `${text}${/\p{Script=Han}/u.test(first) ? '' : ' '}`
}

function autoSpacing(text) {
  const first = text[0]
  const last = text[text.length - 1]

  return `${/\p{Script=Han}/u.test(first) ? '' : ' '}${text}${/\p{Script=Han}/u.test(last) ? '' : ' '}`
}

module.exports = { preSpacing, postSpacing, autoSpacing }
