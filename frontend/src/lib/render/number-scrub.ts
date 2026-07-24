// UI-support: Alt+drag number scrubbing over the highlight <pre>'s .tk-num spans.
// Ported from the origin Scrub manager. Svelte action attached to the .fhi pre.
import type { Action } from 'svelte/action'

export interface ScrubOptions {
  getText: () => string
  setText: (s: string) => void
}

/** Place value (power of 10) of the digit at char index ci within a number string. */
function placeExpForDigit(str: string, ci: number): number {
  const dot = str.indexOf('.')
  const lsbExp = dot < 0 ? 0 : -(str.length - dot - 1)
  if (ci < 0 || ci >= str.length) return lsbExp
  if (!/[0-9]/.test(str[ci])) return lsbExp
  if (dot < 0) return str.length - 1 - ci
  if (ci < dot) return dot - ci - 1
  return -(ci - dot)
}

/** Format val to fracDigits, preserving leading-dot style (.03) of the reference. */
function fmtFixed(val: number, fracDigits: number, refStr: string): string {
  let s = val.toFixed(Math.max(0, fracDigits))
  if (fracDigits > 0 && /^-?0\./.test(s) && /^-?\./.test(refStr)) {
    s = s.replace(/^(-?)0\./, '$1.')
  }
  return s
}

/** Character index within a .tk-num span that sits at clientX (via Range rects). */
function charIndexAtX(span: HTMLElement, clientX: number): number {
  const txt = span.firstChild
  if (txt?.nodeType !== 3) return -1
  const n = (txt as Text).length
  for (let i = 0; i < n; i++) {
    const r = document.createRange()
    r.setStart(txt, i)
    r.setEnd(txt, i + 1)
    const rect = r.getBoundingClientRect()
    if (clientX >= rect.left && clientX <= rect.right) return i
  }
  return n - 1
}

/** Is the '-' immediately before pos a unary minus (part of the number)? */
function unaryMinusBefore(text: string, pos: number): number {
  let i = pos - 1
  while (i >= 0 && text[i] === ' ') i--
  if (i < 0 || text[i] !== '-') return -1
  let j = i - 1
  while (j >= 0 && text[j] === ' ') j--
  const pc = j < 0 ? '' : text[j]
  if (j < 0 || '+-*/%^<>=!&|?:,('.includes(pc)) return i
  return -1
}

interface DragState {
  pos: number
  baseVal: number
  startY: number
  curLen: number
  placeExp: number
  fracDigits: number
  orig: string
}

export const numberScrub: Action<HTMLElement, ScrubOptions> = (pre, options) => {
  let opts = options as ScrubOptions
  let altDown = false
  let drag: DragState | null = null
  // the editable textarea sits on top of the highlight <pre>; while Alt is held
  // we must disable ITS pointer events so mousedown reaches the .tk-num spans.
  const ta = pre.parentElement?.querySelector('textarea') as HTMLTextAreaElement | null

  const setInteractive = (on: boolean) => {
    pre.style.pointerEvents = on ? 'auto' : 'none'
    pre.style.zIndex = on ? '5' : ''
    pre.classList.toggle('scrub-ready', on)
    if (ta) ta.style.pointerEvents = on ? 'none' : ''
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Alt' && !altDown) {
      altDown = true
      setInteractive(true)
    }
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'Alt' && altDown) {
      altDown = false
      if (!drag) setInteractive(false)
    }
  }
  const onBlur = () => {
    altDown = false
    if (!drag) setInteractive(false)
  }

  const onMouseDown = (e: MouseEvent) => {
    const tok = (e.target as HTMLElement).closest('.tk-num') as HTMLElement | null
    if (!tok) return
    e.preventDefault()
    const text = opts.getText()
    let pos = parseInt(tok.dataset.pos as string, 10)
    let len = parseInt(tok.dataset.len as string, 10)
    const um = unaryMinusBefore(text, pos)
    if (um >= 0) {
      len += pos - um
      pos = um
    }
    const orig = text.slice(pos, pos + len)
    const baseVal = parseFloat(orig)
    if (!Number.isFinite(baseVal)) return
    const ci = charIndexAtX(tok, e.clientX)
    const placeExp = placeExpForDigit(tok.textContent || '', ci)
    const dot = orig.indexOf('.')
    const origFrac = dot < 0 ? 0 : orig.length - dot - 1
    const fracDigits = Math.max(origFrac, placeExp < 0 ? -placeExp : 0)
    drag = { pos, baseVal, startY: e.clientY, curLen: len, placeExp, fracDigits, orig }
    document.body.style.cursor = 'ns-resize'
  }

  const onMouseMove = (e: MouseEvent) => {
    if (!drag) return
    const dy = drag.startY - e.clientY // up = positive (VSTi convention)
    let exp = drag.placeExp
    if (e.shiftKey) exp += 1 // coarser ×10
    if (e.ctrlKey || e.metaKey) exp -= 1 // finer ÷10
    const step = 10 ** exp
    const deltaUnits = Math.round(dy / 4) // 4px per step
    let val = drag.baseVal + deltaUnits * step
    const fd = Math.max(drag.fracDigits, exp < 0 ? -exp : 0)
    val = parseFloat(val.toFixed(Math.min(8, fd + 1)))
    const newStr = fmtFixed(val, fd, drag.orig)
    const text = opts.getText()
    opts.setText(text.slice(0, drag.pos) + newStr + text.slice(drag.pos + drag.curLen))
    drag.curLen = newStr.length
  }

  const onMouseUp = () => {
    if (drag) {
      drag = null
      document.body.style.cursor = ''
      if (!altDown) setInteractive(false)
    }
  }

  setInteractive(false)
  pre.addEventListener('mousedown', onMouseDown)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)

  return {
    update(newOpts) {
      opts = newOpts as ScrubOptions
    },
    destroy() {
      pre.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    },
  }
}
