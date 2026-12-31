<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawTable, type TableCamera } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  const cam = $state<TableCamera>({ yaw: -0.6, pitch: 0.5 })
  let dragging = false
  let lastX = 0
  let lastY = 0

  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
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

  // The drag continues outside the canvas, so the pointer is followed on the window.
  $effect(() => {
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  })
</script>

<ViewerFrame
  title="3D Waveform"
  canvasId="table3d"
  height={150}
  {draw}
  {onremove}
  style="cursor:grab"
  onmousedown={onDown}
  ontouchstart={onTouchStart}
  ontouchmove={onTouchMove}
  ontouchend={onUp}
/>
