// UI-support: Canvas 2D drawing for the four visualizers. Imperative render
// functions that take a canvas + data (no module state). Ported for parity.
import { chromaOf, hueOf, isChordTone } from '$lib/logic/dsp/chroma'
import { N } from '$lib/logic/dsp/generate'

/** Resize a canvas for the device pixel ratio and return its 2D context.
    The logical (CSS) height is snapshotted in dataset.h to avoid DPR compounding. */
export function fitCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const d = window.devicePixelRatio || 1
  if (!c.dataset.h) c.dataset.h = c.getAttribute('height') || '0'
  const hCss = parseInt(c.dataset.h, 10)
  if (c.style.height !== hCss + 'px') c.style.height = hCss + 'px'
  const r = c.getBoundingClientRect()
  const bw = Math.round(r.width * d)
  const bh = Math.round(hCss * d)
  if (c.width !== bw) c.width = bw
  if (c.height !== bh) c.height = bh
  const g = c.getContext('2d') as CanvasRenderingContext2D
  g.setTransform(d, 0, 0, d, 0, 0)
  return g
}

export function logicalH(c: HTMLCanvasElement): number {
  if (!c.dataset.h) c.dataset.h = c.getAttribute('height') || '0'
  return parseInt(c.dataset.h, 10)
}

/** Draw the current-frame waveform. Returns the crest-factor label. */
export function drawWave(c: HTMLCanvasElement, buf: Float32Array | undefined): string {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  g.clearRect(0, 0, W, H)
  g.strokeStyle = '#23203a'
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
  const grad = g.createLinearGradient(0, 0, W, 0)
  grad.addColorStop(0, '#ff5cd0')
  grad.addColorStop(0.5, '#7c5cff')
  grad.addColorStop(1, '#4cc9f0')
  g.strokeStyle = grad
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

/** Draw the spectrum (chroma-coloured bars). */
export function drawSpec(
  c: HTMLCanvasElement,
  mag: Float32Array | undefined,
  showBins: number,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  g.clearRect(0, 0, W, H)
  if (!mag) return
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
    g.fillStyle = chord ? `hsl(${hue} 95% 62%)` : `hsl(${hue} 28% 34%)`
    g.fillRect((q - 1) * bw + (bw > 2 ? 1 : 0), H - 14 - h, Math.max(1, bw - (bw > 2 ? 2 : 0)), h)
    if (q === 1 || q % lblStep === 0) {
      g.fillStyle = '#5b5673'
      g.font = '9px JetBrains Mono'
      g.textAlign = 'center'
      g.fillText(String(q), (q - 0.5) * bw, H - 3)
    }
  }
}

export interface TableCamera {
  yaw: number
  pitch: number
}

/** Draw the all-frames 3D table overview. */
export function drawTable(
  c: HTMLCanvasElement,
  table: Float32Array[],
  selFrame: number,
  cam: TableCamera,
): void {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  g.clearRect(0, 0, W, H)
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
  for (const { f, t } of items) {
    const buf = table[f]
    if (!buf) continue
    if (f === sel) {
      g.strokeStyle = 'rgba(255,255,255,.95)'
      g.lineWidth = 2
      g.shadowColor = 'rgba(255,255,255,.9)'
      g.shadowBlur = 8
    } else {
      g.strokeStyle = `hsla(${265 - t * 60} 80% ${45 + t * 25}% / ${0.25 + t * 0.55})`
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
}

/** Draw the phase view. Returns the range info label. */
export function drawPhase(
  c: HTMLCanvasElement,
  phaseArr: Float32Array | null,
  showBins: number,
): string {
  const g = fitCanvas(c)
  const W = c.getBoundingClientRect().width
  const H = logicalH(c)
  g.clearRect(0, 0, W, H)
  if (!phaseArr) {
    g.fillStyle = '#5b5673'
    g.font = '11px JetBrains Mono'
    g.textAlign = 'center'
    g.fillText('— Phaseステージがありません(全倍音サイン整列)—', W / 2, H / 2)
    return ''
  }
  const SHOW = showBins
  let lo = Infinity
  let hi = -Infinity
  for (let q = 1; q <= SHOW; q++) {
    const p = phaseArr[q]
    if (p < lo) lo = p
    if (p > hi) hi = p
  }
  if (!Number.isFinite(lo) || lo === hi) {
    lo = -0.5
    hi = 0.5
  }
  const span = Math.max(hi - lo, 1e-9)
  const yZero = H - 14 - ((0 - lo) / span) * (H - 22)
  if (yZero > 2 && yZero < H - 2) {
    g.strokeStyle = '#2a2740'
    g.setLineDash([3, 3])
    g.beginPath()
    g.moveTo(0, yZero)
    g.lineTo(W, yZero)
    g.stroke()
    g.setLineDash([])
    g.fillStyle = '#5b5673'
    g.font = '9px JetBrains Mono'
    g.textAlign = 'left'
    g.fillText('0', 2, yZero - 2)
  }
  const bw = W / SHOW
  const lblStep = SHOW <= 64 ? 8 : SHOW <= 128 ? 16 : SHOW <= 256 ? 32 : 64
  for (let q = 1; q <= SHOW; q++) {
    const p = phaseArr[q]
    const yTop = H - 14 - ((p - lo) / span) * (H - 22)
    const barH = Math.abs(yZero - yTop)
    const yBar = Math.min(yZero, yTop)
    const pc = chromaOf(q)
    const hue = hueOf(pc)
    const chord = isChordTone(pc)
    g.fillStyle = chord ? `hsl(${hue} 95% 62%)` : `hsl(${hue} 28% 34%)`
    g.fillRect(
      (q - 1) * bw + (bw > 2 ? 1 : 0),
      yBar,
      Math.max(1, bw - (bw > 2 ? 2 : 0)),
      Math.max(1, barH),
    )
    if (q === 1 || q % lblStep === 0) {
      g.fillStyle = '#5b5673'
      g.font = '9px JetBrains Mono'
      g.textAlign = 'center'
      g.fillText(String(q), (q - 0.5) * bw, H - 3)
    }
  }
  g.fillStyle = '#5b5673'
  g.font = '9px JetBrains Mono'
  g.textAlign = 'right'
  g.fillText(hi.toFixed(2) + ' cyc', W - 3, 11)
  g.fillText(lo.toFixed(2), W - 3, H - 16)
  return `range ${lo.toFixed(2)}…${hi.toFixed(2)} cyc (1 cyc = 360°)`
}
