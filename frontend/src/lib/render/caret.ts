// UI-support: pixel coordinates of a textarea's caret (mirror-div technique),
// relative to the textarea's offset parent. Used to place the autocomplete popup.
const MIRRORED_PROPS = [
  'boxSizing',
  'width',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textTransform',
  'wordSpacing',
] as const

export interface CaretCoords {
  left: number
  top: number
  height: number
}

export function caretCoords(ta: HTMLTextAreaElement): CaretCoords {
  const div = document.createElement('div')
  const style = getComputedStyle(ta)
  for (const prop of MIRRORED_PROPS) {
    div.style[prop] = style[prop]
  }
  div.style.position = 'absolute'
  div.style.visibility = 'hidden'
  div.style.whiteSpace = 'pre-wrap'
  div.style.wordBreak = 'break-word'
  div.style.overflowWrap = 'anywhere'
  div.style.overflow = 'hidden'

  const caret = ta.selectionStart
  div.textContent = ta.value.slice(0, caret)
  const marker = document.createElement('span')
  marker.textContent = ta.value.slice(caret) || '.'
  div.appendChild(marker)

  document.body.appendChild(div)
  // align the mirror to the textarea, then read the marker offset within it
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2
  const left = marker.offsetLeft
  const top = marker.offsetTop
  document.body.removeChild(div)

  return { left: left - ta.scrollLeft, top: top - ta.scrollTop, height: lineHeight }
}
