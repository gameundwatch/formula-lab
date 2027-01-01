import { CHORD_ENABLED, chromaOf, hueOf, isChordTone } from '$lib/logic/dsp/chroma'
import { type ContourPoint, oddShare } from '$lib/logic/dsp/contour'
import { N } from '$lib/logic/dsp/generate'
import { intervalOf } from '$lib/logic/dsp/interval'
import type { WaveformStats } from '$lib/logic/dsp/stats'
import { frameRowCenter, phaseMapPixels } from '$lib/logic/phase-map'
import { polarAngle, polarPath, polarZeroRadius } from '$lib/logic/polar'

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

/**
 * Draws the frame wound once around a circle: the zero circle and a spoke at
 * 12 o'clock, where the cycle starts, then the waveform clockwise from there.
 */
export function drawPolar(c: HTMLCanvasElement, buf: Float32Array | undefined): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  const cx = W / 2
  const cy = H / 2
  const outer = Math.max(0, Math.min(W, H) / 2 - 10)
  g.strokeStyle = themeVar(c, '--canvas-grid')
  g.lineWidth = 1
  g.beginPath()
  g.arc(cx, cy, polarZeroRadius(outer), 0, 2 * Math.PI)
  g.moveTo(cx, cy)
  g.lineTo(cx + outer * Math.cos(polarAngle(0)), cy + outer * Math.sin(polarAngle(0)))
  g.stroke()
  if (!buf) return
  // The colour follows the amplitude as in the 2D Waveform: --wave-from at +1 (the
  // outer radius), --wave-to at -1 (the centre).
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, outer))
  grad.addColorStop(0, themeVar(c, '--wave-to'))
  grad.addColorStop(0.5, themeVar(c, '--wave-mid'))
  grad.addColorStop(1, themeVar(c, '--wave-from'))
  g.strokeStyle = grad
  g.lineWidth = 2
  g.lineJoin = 'round'
  const pts = polarPath(buf, N, cx, cy, outer)
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.stroke()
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

/** Harmonics quieter than this, relative to the loudest shown, get no interval label. */
const INTERVAL_MIN_REL = 1e-3
/** The least distance in CSS pixels between two interval labels. */
const INTERVAL_LABEL_GAP = 11
/** Room above the tallest bar for a label written upward. */
const INTERVAL_LABEL_ROOM = 30

/**
 * Draws the harmonic magnitudes as bars, like drawSpec, each with its interval above the
 * fundamental written upward over it. When labels would overlap, the louder harmonic keeps
 * its label.
 */
export function drawInterval(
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
  const tops = new Float32Array(SHOW + 1)
  g.font = monoFont(c, 9)
  for (let q = 1; q <= SHOW; q++) {
    const v = Math.abs(mag[q]) / mx
    const pc = chromaOf(q)
    const h = v ** 0.7 * (H - 14 - INTERVAL_LABEL_ROOM)
    tops[q] = H - 14 - h
    g.fillStyle = chromaFill(c, hueOf(pc), isChordTone(pc))
    g.fillRect((q - 1) * bw + (bw > 2 ? 1 : 0), H - 14 - h, Math.max(1, bw - (bw > 2 ? 2 : 0)), h)
    if (q === 1 || q % lblStep === 0) {
      g.fillStyle = label
      g.textAlign = 'center'
      g.fillText(String(q), (q - 0.5) * bw, H - 3)
    }
  }
  // Loudest first, so a quiet harmonic never hides a loud one's label.
  const order: number[] = []
  for (let q = 1; q <= SHOW; q++) if (Math.abs(mag[q]) / mx >= INTERVAL_MIN_REL) order.push(q)
  order.sort((a, b) => Math.abs(mag[b]) - Math.abs(mag[a]))
  const placed: number[] = []
  g.fillStyle = label
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  for (const q of order) {
    const x = (q - 0.5) * bw
    if (placed.some((p) => Math.abs(p - x) < INTERVAL_LABEL_GAP)) continue
    placed.push(x)
    g.save()
    g.translate(x, tops[q] - 3)
    g.rotate(-Math.PI / 2)
    g.fillText(intervalOf(q).label, 0, 0)
    g.restore()
  }
  g.textBaseline = 'alphabetic'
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

/** The map of each Spectral Amp Map canvas, kept so that moving Position redraws only the line. */
const ampMapLayers = new WeakMap<
  HTMLCanvasElement,
  { levels: Float32Array[]; key: string; layer: HTMLCanvasElement }
>()

/**
 * Draws every frame's harmonic levels (`ampMapLevels`): harmonic q left to right, frame 1
 * at the top. Each harmonic is one unbroken vertical line; its glow widens and brightens
 * where the harmonic is loud. Where a column is too narrow for the width to read, only the
 * brightness carries the level. A line parallel to the harmonic axis marks the frame at
 * the current Position.
 */
export function drawAmpMap(c: HTMLCanvasElement, levels: Float32Array[], selFrame: number): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  const total = levels.length
  const show = total ? levels[0].length : 0
  const top = 4
  const bottom = H - 14
  const label = themeVar(c, '--canvas-label')
  const chord = themeVar(c, '--chroma-chord')
  const other = themeVar(c, '--chroma-other')
  const inset = themeVar(c, '--inset')

  // The chord tones change the colours without a theme change, so they are part of the key.
  const tones = [...CHORD_ENABLED].join(',')
  const key = [c.width, c.height, W, H, inset, label, chord, other, tones, monoFont(c, 9)].join('|')
  let cached = ampMapLayers.get(c)
  if (!cached || cached.levels !== levels || cached.key !== key) {
    const layer = document.createElement('canvas')
    layer.width = c.width
    layer.height = c.height
    const lg = layer.getContext('2d') as CanvasRenderingContext2D
    lg.setTransform(c.width / Math.max(1, W), 0, 0, c.height / Math.max(1, H), 0, 0)
    paintAmpMap(lg)
    cached = { levels, key, layer }
    ampMapLayers.set(c, cached)
  }
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, c.width, c.height)
  g.drawImage(cached.layer, 0, 0)
  g.setTransform(c.width / Math.max(1, W), 0, 0, c.height / Math.max(1, H), 0, 0)
  if (!total) return

  // The current frame: a line across every harmonic, with its number at the left end.
  const sel = Math.max(0, Math.min(total - 1, selFrame || 0))
  const y = top + ((sel + 0.5) / total) * (bottom - top)
  g.strokeStyle = themeVar(c, '--frame-sel')
  g.shadowColor = themeVar(c, '--frame-sel-glow')
  g.shadowBlur = 6
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(0, y)
  g.lineTo(W, y)
  g.stroke()
  g.shadowBlur = 0
  g.fillStyle = themeVar(c, '--frame-sel')
  g.font = monoFont(c, 9)
  g.textAlign = 'left'
  g.fillText(String(sel + 1), 3, y < top + 12 ? y + 11 : y - 3)

  function paintAmpMap(lg: CanvasRenderingContext2D): void {
    lg.fillStyle = inset
    lg.fillRect(0, 0, W, H)
    if (!total || !show) return
    const bw = W / show
    // The widest a glow gets: most of its column, so neighbours stay apart.
    const maxHalf = Math.max(0.5, bw * 0.45)
    const wide = bw >= 3
    const rowY = (f: number) => top + ((f + 0.5) / total) * (bottom - top)
    const lblStep = show <= 64 ? 8 : show <= 128 ? 16 : show <= 256 ? 32 : 64
    for (let q = 1; q <= show; q++) {
      const pc = chromaOf(q)
      const tone = `${hueOf(pc)} ${isChordTone(pc) ? chord : other}`
      const x = (q - 0.5) * bw
      // Brightness: one stop per frame, from faint at silence to full at the loudest.
      const grad = lg.createLinearGradient(0, rowY(0), 0, rowY(total - 1) + 1e-3)
      for (let f = 0; f < total; f++) {
        const a = 0.12 + 0.88 * levels[f][q - 1]
        grad.addColorStop(total > 1 ? f / (total - 1) : 0, `hsl(${tone} / ${a.toFixed(3)})`)
      }
      lg.fillStyle = grad
      if (wide) {
        // Width: the glow's outline, down the left edge and back up the right.
        const half = (f: number) => 0.5 + levels[f][q - 1] * (maxHalf - 0.5)
        lg.beginPath()
        lg.moveTo(x - half(0), top)
        for (let f = 0; f < total; f++) lg.lineTo(x - half(f), rowY(f))
        lg.lineTo(x - half(total - 1), bottom)
        lg.lineTo(x + half(total - 1), bottom)
        for (let f = total - 1; f >= 0; f--) lg.lineTo(x + half(f), rowY(f))
        lg.lineTo(x + half(0), top)
        lg.closePath()
        lg.fill()
      } else {
        lg.fillRect((q - 1) * bw, top, Math.max(1, bw), bottom - top)
      }
      if (q === 1 || q % lblStep === 0) {
        lg.fillStyle = label
        lg.font = monoFont(c, 9)
        // The last label is kept inside the canvas rather than centred past its edge.
        const text = String(q)
        const fits = x + lg.measureText(text).width / 2 <= W - 2
        lg.textAlign = fits ? 'center' : 'right'
        lg.fillText(text, fits ? x : W - 2, H - 3)
      }
    }
  }
}

/**
 * Draws the phase of every frame at once: harmonics 1..showBins across, frames down
 * (frame 0 at the top), each cell coloured by its phase on a closed hue wheel. A harmonic
 * with no phase (NaN) is left as the well. The current frame is marked by a line parallel
 * to the harmonic axis, in the colour the 3D Waveform marks it with.
 */
export function drawPhaseMap(
  c: HTMLCanvasElement,
  phases: readonly Float32Array[],
  selFrame: number,
  showBins: number,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  if (!phases.length) return
  const SHOW = showBins
  const mapH = H - 14
  // The chord-tone saturation and lightness ("S% L%"), so the map follows the theme.
  const [sat, light] = themeVar(c, '--chroma-chord')
    .split(/\s+/)
    .map((v) => parseFloat(v) / 100)
  const px = phaseMapPixels(phases, SHOW, sat || 0.7, light || 0.55)
  const img = new OffscreenCanvas(SHOW, phases.length)
  const ig = img.getContext('2d') as OffscreenCanvasRenderingContext2D
  ig.putImageData(new ImageData(px, SHOW, phases.length), 0, 0)
  g.imageSmoothingEnabled = false
  g.drawImage(img, 0, 0, W, mapH)

  const y = frameRowCenter(selFrame, phases.length, mapH)
  g.strokeStyle = themeVar(c, '--frame-sel')
  g.shadowColor = themeVar(c, '--frame-sel-glow')
  g.shadowBlur = 6
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(0, y)
  g.lineTo(W, y)
  g.stroke()
  g.shadowBlur = 0

  const bw = W / SHOW
  const lblStep = SHOW <= 64 ? 8 : SHOW <= 128 ? 16 : SHOW <= 256 ? 32 : 64
  g.fillStyle = themeVar(c, '--canvas-label')
  g.font = monoFont(c, 9)
  g.textAlign = 'center'
  for (let q = 1; q <= SHOW; q++) {
    if (q === 1 || q % lblStep === 0) g.fillText(String(q), (q - 0.5) * bw, H - 3)
  }
}

/**
 * The lines of the Waveform Stats viewer, in legend order. `axis` says which scale a
 * line is read on: `amp` is the left axis (sample units, full scale = 1), `db` the
 * right one. The dB line is dashed so its scale can be told apart at a glance.
 */
export const STAT_LINES = [
  { key: 'peak', label: 'Peak', color: '--stat-peak', axis: 'amp', dash: false },
  { key: 'rms', label: 'RMS', color: '--stat-rms', axis: 'amp', dash: false },
  { key: 'crest', label: 'Crest', color: '--stat-crest', axis: 'db', dash: true },
  { key: 'dc', label: 'DC', color: '--stat-dc', axis: 'amp', dash: false },
  { key: 'edge', label: 'Edge', color: '--stat-edge', axis: 'amp', dash: false },
  { key: 'delta', label: 'Delta', color: '--stat-delta', axis: 'amp', dash: false },
] as const satisfies readonly {
  key: keyof WaveformStats
  label: string
  color: string
  axis: 'amp' | 'db'
  dash: boolean
}[]

/** Rounds up to a multiple of `step`, at least `min`. */
function ceilTo(v: number, step: number, min: number): number {
  return Math.max(min, Math.ceil(v / step - 1e-9) * step)
}

/**
 * Draws per-frame statistics as lines over the frames, the current frame marked by a
 * vertical line with a dot on each line. Two scales share the plot: amplitudes on the
 * left (down to the most negative DC, so a negative offset stays visible), the crest
 * factor in dB on the right, its labels in the crest colour.
 */
export function drawStats(
  c: HTMLCanvasElement,
  stats: WaveformStats | null,
  selFrame: number,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  clearToInset(c, g, W, H)
  if (!stats?.peak.length) return
  const F = stats.peak.length
  const sel = Math.max(0, Math.min(F - 1, selFrame || 0))
  const label = themeVar(c, '--canvas-label')
  const crestColor = themeVar(c, '--stat-crest')

  // scales
  let ampHi = 0
  let ampLo = 0
  let dbHi = 0
  for (const line of STAT_LINES) {
    for (const v of stats[line.key]) {
      if (Number.isNaN(v)) continue
      if (line.axis === 'db') dbHi = Math.max(dbHi, v)
      else {
        ampHi = Math.max(ampHi, v)
        ampLo = Math.min(ampLo, v)
      }
    }
  }
  ampHi = ceilTo(ampHi, 0.25, 0.25)
  ampLo = ampLo < 0 ? -ceilTo(-ampLo, 0.25, 0.25) : 0
  dbHi = ceilTo(dbHi, 3, 6)

  const L = 32
  const R = 34
  const T = 8
  const B = 16
  const plotW = Math.max(1, W - L - R)
  const plotH = Math.max(1, H - T - B)
  const xOf = (f: number) => L + (F > 1 ? (f / (F - 1)) * plotW : plotW / 2)
  const yAmp = (v: number) => T + ((ampHi - v) / (ampHi - ampLo)) * plotH
  const yDb = (v: number) => T + ((dbHi - v) / dbHi) * plotH

  // grid: the top and bottom of the plot, and amplitude zero
  g.lineWidth = 1
  g.strokeStyle = themeVar(c, '--canvas-grid')
  g.beginPath()
  g.moveTo(L, T)
  g.lineTo(L + plotW, T)
  g.moveTo(L, T + plotH)
  g.lineTo(L + plotW, T + plotH)
  g.stroke()
  if (ampLo < 0) {
    g.strokeStyle = themeVar(c, '--canvas-zero')
    g.setLineDash([3, 3])
    g.beginPath()
    g.moveTo(L, yAmp(0))
    g.lineTo(L + plotW, yAmp(0))
    g.stroke()
    g.setLineDash([])
  }

  // axis labels: amplitude on the left, dB on the right, frames along the bottom
  g.font = monoFont(c, 9)
  g.fillStyle = label
  g.textAlign = 'right'
  g.textBaseline = 'middle'
  g.fillText(ampHi.toFixed(2), L - 4, yAmp(ampHi))
  g.fillText('0', L - 4, yAmp(0))
  if (ampLo < 0) g.fillText(ampLo.toFixed(2), L - 4, yAmp(ampLo))
  g.fillStyle = crestColor
  g.textAlign = 'left'
  g.fillText(`${dbHi} dB`, L + plotW + 4, yDb(dbHi))
  g.fillText('0 dB', L + plotW + 4, yDb(0))
  g.fillStyle = label
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.fillText('0', L, H - 3)
  if (F > 1) {
    g.textAlign = 'right'
    g.fillText(String(F - 1), L + plotW, H - 3)
  }

  // the current frame
  const xs = xOf(sel)
  g.strokeStyle = themeVar(c, '--frame-sel')
  g.globalAlpha = 0.5
  g.beginPath()
  g.moveTo(xs, T)
  g.lineTo(xs, T + plotH)
  g.stroke()
  g.globalAlpha = 1

  // the lines; NaN (no previous frame, a silent frame) leaves a gap
  g.lineWidth = 1.5
  for (const line of STAT_LINES) {
    const arr = stats[line.key]
    const y = line.axis === 'db' ? yDb : yAmp
    const color = themeVar(c, line.color)
    g.strokeStyle = color
    g.setLineDash(line.dash ? [4, 3] : [])
    g.beginPath()
    let pen = false
    for (let f = 0; f < F; f++) {
      const v = arr[f]
      if (Number.isNaN(v)) {
        pen = false
        continue
      }
      if (pen) g.lineTo(xOf(f), y(v))
      else g.moveTo(xOf(f), y(v))
      pen = true
    }
    g.stroke()
    g.setLineDash([])
    const v = arr[sel]
    if (!Number.isNaN(v)) {
      g.fillStyle = color
      g.beginPath()
      g.arc(xs, y(v), 2.5, 0, Math.PI * 2)
      g.fill()
    }
  }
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
