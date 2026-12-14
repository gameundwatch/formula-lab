<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawTable, type TableCamera } from '$lib/render/draw'

  let canvas: HTMLCanvasElement
  const cam = $state<TableCamera>({ yaw: -0.6, pitch: 0.5 })
  let dragging = false
  let lastX = 0
  let lastY = 0

  function redraw() {
    if (!canvas) return
    const wt = app.wavetable
    drawTable(canvas, wt ? wt.table : [], app.pos, cam)
  }

  function orbit(dx: number, dy: number) {
    cam.yaw += dx * 0.01
    cam.pitch = Math.max(0.05, Math.min(1.4, cam.pitch + dy * 0.006))
  }

  function onDown(e: MouseEvent) {
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    e.preventDefault()
  }
  function onMove(e: MouseEvent) {
    if (!dragging) return
    orbit(e.clientX - lastX, e.clientY - lastY)
    lastX = e.clientX
    lastY = e.clientY
  }
  function onUp() {
    dragging = false
  }

  function onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1) return
    dragging = true
    lastX = e.touches[0].clientX
    lastY = e.touches[0].clientY
    e.preventDefault()
  }
  function onTouchMove(e: TouchEvent) {
    if (!dragging || e.touches.length !== 1) return
    orbit(e.touches[0].clientX - lastX, e.touches[0].clientY - lastY)
    lastX = e.touches[0].clientX
    lastY = e.touches[0].clientY
    e.preventDefault()
  }

  $effect(() => {
    void app.themeVersion // canvas colours come from the theme
    void app.wavetable
    void app.pos
    void cam.yaw
    void cam.pitch
    redraw()
    window.addEventListener('resize', redraw)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('resize', redraw)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  })
</script>

<h2 style="margin-top:12px">Table</h2>
<canvas
  bind:this={canvas}
  id="table3d"
  height="150"
  style="cursor:grab"
  onmousedown={onDown}
  ontouchstart={onTouchStart}
  ontouchmove={onTouchMove}
  ontouchend={onUp}
></canvas>
