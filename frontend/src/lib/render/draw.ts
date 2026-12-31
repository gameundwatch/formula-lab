import { chromaOf, hueOf, isChordTone } from '$lib/logic/dsp/chroma'
import { type ContourPoint, oddShare } from '$lib/logic/dsp/contour'
import { N } from '$lib/logic/dsp/generate'

/**
 * Sizes the backing store to the canvas's CSS box times the device pixel ratio. The
 * CSS box is set by the viewer's frame, never by the backing store, so redrawing
 * cannot make the canvas grow.
 */
export function fitCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const d = window.devicePixelRatio || 1
  const r = c.getBoundingClientRect()
  const bw = Math.round(r.width * d)
  const bh = Math.round(r.height * d)
  if (c.width !== bw) c.width = bw
  if (c.height !== bh) c.height = bh
  const g = c.getContext('2d') as CanvasRenderingContext2D
  g.setTransform(d, 0, 0, d, 0, 0)
  return g
}

/** The canvas height in CSS pixels. */
export function logicalH(c: HTMLCanvasElement): number {
  return c.getBoundingClientRect().height
}

/**
 * Canvas colours come from the theme's CSS variables on the canvas, so a theme
 * change reaches the views without touching this file.
 */
function themeVar(c: HTMLCanvasElement, name: string): string {
  return getComputedStyle(c).getPropertyValue(name).trim()
}

/** The waveform colours, from +1 to -1 along the gradient's axis. */
function addWaveStops(c: HTMLCanvasElement, grad: CanvasGradient): CanvasGradient {
  grad.addColorStop(0, themeVar(c, '--wave-from'))
  grad.addColorStop(0.5, themeVar(c, '--wave-mid'))
  grad.addColorStop(1, themeVar(c, '--wave-to'))
  return grad
}

/**
 * Clears the canvas to the theme's well colour. The colour is painted into the
 * canvas rather than left to the CSS background: Chromium keeps showing a canvas's
 * old CSS background after a theme switch even though the computed value changed.
 */
function clearToInset(
  c: HTMLCanvasElement,
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
): void {
  g.clearRect(0, 0, W, H)
  g.fillStyle = themeVar(c, '--inset')
  g.fillRect(0, 0, W, H)
}

/** The app's monospace font (`--mono`) at a pixel size, for canvas labels. */
function monoFont(c: HTMLCanvasElement, px: number): string {
  return `${px}px ${themeVar(c, '--mono') || 'monospace'}`
}

function chromaFill(c: HTMLCanvasElement, hue: number, chord: boolean): string {
  return `hsl(${hue} ${themeVar(c, chord ? '--chroma-chord' : '--chroma-other')})`
}

/** Returns the crest-factor label. */
export function drawWave(c: HTMLCanvasElement, buf: Float32Array | undefined): string {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  g.strokeStyle = themeVar(c, '--canvas-grid')
  // The context keeps the waveform's width from the last draw; the grid is always 1px.
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(0, H / 2)
  g.lineTo(W, H / 2)
  g.stroke()
  if (!buf) return ''
  let pk = 0
  let sq = 0
  for (let n = 0; n < N; n++) {
    const a = Math.abs(buf[n])
    if (a > pk) pk = a
    sq += buf[n] * buf[n]
  }
  const rms = Math.sqrt(sq / N)
  const crest = rms > 1e-9 ? 'Crest ' + ((20 * Math.log10(pk / rms)).toFixed(2) + ' dB') : ''
  // The colour follows the amplitude: --wave-from at +1 (top), --wave-to at -1 (bottom).
  g.strokeStyle = addWaveStops(c, g.createLinearGradient(0, 12, 0, H - 12))
  g.lineWidth = 2
  g.beginPath()
  for (let i = 0; i < W; i++) {
    const v = buf[Math.floor((i / W) * N)]
    const yv = H / 2 - v * (H / 2 - 12)
    i ? g.lineTo(i, yv) : g.moveTo(i, yv)
  }
  g.stroke()
  return crest
}

export function drawSpec(
  c: HTMLCanvasElement,
  mag: Float32Array | undefined,
  showBins: number,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  if (!mag) return
  const label = themeVar(c, '--canvas-label')
  const SHOW = showBins
  let mx = 0
  for (let q = 1; q <= SHOW; q++) mx = Math.max(mx, Math.abs(mag[q]))
  if (mx < 1e-9) mx = 1
  const bw = W / SHOW
  const lblStep = SHOW <= 64 ? 8 : SHOW <= 128 ? 16 : SHOW <= 256 ? 32 : 64
  for (let q = 1; q <= SHOW; q++) {
    const v = Math.abs(mag[q]) / mx
    const pc = chromaOf(q)
    const hue = hueOf(pc)
    const chord = isChordTone(pc)
    const h = v ** 0.7 * (H - 18)
    g.fillStyle = chromaFill(c, hue, chord)
    g.fillRect((q - 1) * bw + (bw > 2 ? 1 : 0), H - 14 - h, Math.max(1, bw - (bw > 2 ? 2 : 0)), h)
    if (q === 1 || q % lblStep === 0) {
      g.fillStyle = label
      g.font = monoFont(c, 9)
      g.textAlign = 'center'
      g.fillText(String(q), (q - 0.5) * bw, H - 3)
    }
  }
}

export interface TableCamera {
  yaw: number
  pitch: number
}

export function drawTable(
  c: HTMLCanvasElement,
  table: Float32Array[],
  selFrame: number,
  cam: TableCamera,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  if (!table.length) return
  const total = table.length
  const sel = Math.max(0, Math.min(total - 1, selFrame || 0))
  const cx = W / 2
  const cy = H / 2
  const cyaw = Math.cos(cam.yaw)
  const syaw = Math.sin(cam.yaw)
  const cpit = Math.cos(cam.pitch)
  const spit = Math.sin(cam.pitch)
  const SX = W * 0.4
  const SZ = H * 0.62
  const SY = H * 0.34
  const project = (px: number, pz: number, py: number): [number, number] => {
    const X = px
    const Z = pz - 0.5
    const Y = py
    const X1 = X * cyaw - Z * syaw
    const Z1 = X * syaw + Z * cyaw
    return [cx + X1 * SX, cy - Y * SY * cpit - Z1 * SZ * spit]
  }
  const items: { f: number; t: number }[] = []
  for (let f = 0; f < total; f++) items.push({ f, t: total > 1 ? f / (total - 1) : 0 })
  items.sort((a, b) => (b.t - 0.5) * cyaw - (a.t - 0.5) * cyaw)
  const STEPS = total > 128 ? 96 : 160
  // "<alpha of the first frame> <alpha of the last frame>": depth shows as fading.
  const [fadeFrom, fadeTo] = themeVar(c, '--frame-fade')
    .split(/\s+/)
    .map((v) => parseFloat(v))
  for (const { f, t } of items) {
    const buf = table[f]
    if (!buf) continue
    if (f === sel) {
      g.strokeStyle = themeVar(c, '--frame-sel')
      g.lineWidth = 2
      g.shadowColor = themeVar(c, '--frame-sel-glow')
      g.globalAlpha = 1
      g.shadowBlur = 8
    } else {
      g.strokeStyle = frameGradient(g, project, t)
      g.globalAlpha = fadeFrom + t * (fadeTo - fadeFrom)
      g.lineWidth = 1.2
      g.shadowBlur = 0
    }
    g.beginPath()
    for (let i = 0; i <= STEPS; i++) {
      const px = -1 + 2 * (i / STEPS)
      const v = buf[Math.floor((i / STEPS) * (N - 1))]
      const [sx, sy] = project(px, t, v)
      i ? g.lineTo(sx, sy) : g.moveTo(sx, sy)
    }
    g.stroke()
  }
  g.shadowBlur = 0
  g.globalAlpha = 1

  /**
   * Colours a frame by amplitude. The frame's zero line is slanted on screen, so the
   * gradient's axis is the amplitude direction with its slant along that line removed:
   * every point at the same amplitude then gets the same colour.
   */
  function frameGradient(
    ctx: CanvasRenderingContext2D,
    proj: (px: number, pz: number, py: number) => [number, number],
    t: number,
  ): CanvasGradient | string {
    const [mx, my] = proj(0, t, 0)
    const [ax, ay] = proj(-1, t, 0)
    const [bx, by] = proj(1, t, 0)
    const [ux, uy] = proj(0, t, 1)
    const dx = bx - ax
    const dy = by - ay
    let vx = ux - mx
    let vy = uy - my
    const len2 = dx * dx + dy * dy
    if (len2 > 1e-9) {
      const along = (vx * dx + vy * dy) / len2
      vx -= along * dx
      vy -= along * dy
    }
    if (vx * vx + vy * vy < 1e-6) return themeVar(c, '--wave-mid')
    return addWaveStops(c, ctx.createLinearGradient(mx + vx, my + vy, mx - vx, my - vy))
  }
}

/**
 * Draws the output's phase per harmonic (`Wavetable.phases`: cycles in [-0.5, 0.5), NaN for a
 * harmonic too quiet to have one, which is left out).
 */
export function drawPhase(
  c: HTMLCanvasElement,
  phaseArr: Float32Array | null,
  showBins: number,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  const label = themeVar(c, '--canvas-label')
  if (!phaseArr) return
  const SHOW = showBins
  const lo = -0.5
  const hi = 0.5
  const span = hi - lo
  const yZero = H - 14 - ((0 - lo) / span) * (H - 22)
  if (yZero > 2 && yZero < H - 2) {
    g.strokeStyle = themeVar(c, '--canvas-zero')
    g.setLineDash([3, 3])
    g.beginPath()
    g.moveTo(0, yZero)
    g.lineTo(W, yZero)
    g.stroke()
    g.setLineDash([])
    g.fillStyle = label
    g.font = monoFont(c, 9)
    g.textAlign = 'left'
    g.fillText('0', 2, yZero - 2)
  }
  const bw = W / SHOW
  const lblStep = SHOW <= 64 ? 8 : SHOW <= 128 ? 16 : SHOW <= 256 ? 32 : 64
  for (let q = 1; q <= SHOW; q++) {
    const p = phaseArr[q]
    if (q === 1 || q % lblStep === 0) {
      g.fillStyle = label
      g.font = monoFont(c, 9)
      g.textAlign = 'center'
      g.fillText(String(q), (q - 0.5) * bw, H - 3)
    }
    if (Number.isNaN(p)) continue // too quiet: its phase is round-off
    const yTop = H - 14 - ((p - lo) / span) * (H - 22)
    const barH = Math.abs(yZero - yTop)
    const yBar = Math.min(yZero, yTop)
    const pc = chromaOf(q)
    const hue = hueOf(pc)
    const chord = isChordTone(pc)
    g.fillStyle = chromaFill(c, hue, chord)
    g.fillRect(
      (q - 1) * bw + (bw > 2 ? 1 : 0),
      yBar,
      Math.max(1, bw - (bw > 2 ? 2 : 0)),
      Math.max(1, barH),
    )
  }
  g.fillStyle = label
  g.font = monoFont(c, 9)
  g.textAlign = 'right'
  g.fillText(hi.toFixed(2) + ' cyc', W - 3, 11)
  g.fillText(lo.toFixed(2), W - 3, H - 16)
}

/** The smallest 1, 2 or 5 times a power of ten at or above `v` (at least 1). */
function niceCeil(v: number): number {
  if (!(v > 1)) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}

/**
 * Draws the Spectral Contour: centroid and spread (left axis, in harmonics, from 0 to a
 * rounded maximum over all frames) and the odd/even energy ratio (right axis, drawn as
 * the odd share r / (1 + r) so that "odd only" stays on the chart), one point per
 * frame. A vertical line marks the frame at the current Position. A silent frame
 * breaks the lines.
 */
export function drawContour(c: HTMLCanvasElement, points: ContourPoint[], selFrame: number): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  if (!points.length) return
  const label = themeVar(c, '--canvas-label')
  const colCentroid = themeVar(c, '--wave-from')
  const colSpread = themeVar(c, '--wave-mid')
  const colOddEven = themeVar(c, '--wave-to')
  const L = 30
  const R = W - 22
  const T = 18
  const B = H - 14
  const total = points.length
  const sel = Math.max(0, Math.min(total - 1, selFrame || 0))
  const xOf = (f: number) => (total > 1 ? L + (f / (total - 1)) * (R - L) : (L + R) / 2)
  let hiH = 0
  for (const p of points) {
    if (p.centroid > hiH) hiH = p.centroid
    if (p.spread > hiH) hiH = p.spread
  }
  const maxH = niceCeil(hiH)
  const yH = (v: number) => B - (v / maxH) * (B - T)
  const yShare = (s: number) => B - s * (B - T)

  // grid at 0, half and full scale, shared by both axes
  g.lineWidth = 1
  g.strokeStyle = themeVar(c, '--canvas-grid')
  g.beginPath()
  for (const s of [0, 0.5, 1]) {
    const y = Math.round(yShare(s)) + 0.5
    g.moveTo(L, y)
    g.lineTo(R, y)
  }
  g.stroke()
  g.font = monoFont(c, 9)
  g.textBaseline = 'middle'
  g.fillStyle = label
  g.textAlign = 'right'
  for (const v of [0, maxH / 2, maxH]) g.fillText(String(v), L - 4, yH(v))
  g.textAlign = 'left'
  g.fillStyle = colOddEven
  // the ratio at each grid line: share 0 -> 0, 0.5 -> 1, 1 -> only odd
  g.fillText('0', R + 4, yShare(0))
  g.fillText('1', R + 4, yShare(0.5))
  g.fillText('∞', R + 4, yShare(1))
  g.textBaseline = 'alphabetic'
  g.fillStyle = label
  g.textAlign = 'left'
  g.fillText('frame 1', L, H - 3)
  g.textAlign = 'right'
  g.fillText(String(total), R, H - 3)

  const line = (y: (p: ContourPoint) => number, color: string, dash: number[]) => {
    g.strokeStyle = color
    g.fillStyle = color
    g.lineWidth = 1.6
    g.setLineDash(dash)
    g.beginPath()
    let open = false
    for (let f = 0; f < total; f++) {
      const v = y(points[f])
      if (!Number.isFinite(v)) {
        open = false
        continue
      }
      open ? g.lineTo(xOf(f), v) : g.moveTo(xOf(f), v)
      open = true
    }
    g.stroke()
    g.setLineDash([])
    const v = y(points[sel])
    if (Number.isFinite(v)) {
      g.beginPath()
      g.arc(xOf(sel), v, 2.5, 0, 2 * Math.PI)
      g.fill()
    }
  }

  // the frame at the current Position, under the lines
  g.strokeStyle = themeVar(c, '--frame-sel')
  g.lineWidth = 1
  g.globalAlpha = 0.5
  g.beginPath()
  g.moveTo(Math.round(xOf(sel)) + 0.5, T)
  g.lineTo(Math.round(xOf(sel)) + 0.5, B)
  g.stroke()
  g.globalAlpha = 1

  line((p) => yShare(oddShare(p.oddEven)), colOddEven, [])
  line((p) => yH(p.spread), colSpread, [4, 3])
  line((p) => yH(p.centroid), colCentroid, [])

  // each axis's unit above it: harmonics on the left, the odd/even ratio on the right
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.fillStyle = label
  g.fillText('harm', 2, 8)
  g.textAlign = 'right'
  g.fillStyle = colOddEven
  g.fillText('O/E', W - 2, 8)

  // legend: one swatch per line, in its line's style
  const items: [string, string, number[]][] = [
    ['Centroid', colCentroid, []],
    ['Spread', colSpread, [4, 3]],
    ['Odd/Even', colOddEven, []],
  ]
  g.textAlign = 'left'
  let x = L
  for (const [name, color, dash] of items) {
    g.strokeStyle = color
    g.lineWidth = 1.6
    g.setLineDash(dash)
    g.beginPath()
    g.moveTo(x, 8)
    g.lineTo(x + 14, 8)
    g.stroke()
    g.setLineDash([])
    g.fillStyle = label
    g.fillText(name, x + 18, 8)
    x += 18 + g.measureText(name).width + 12
  }
  g.textBaseline = 'alphabetic'
}
