<script lang="ts">
  // Placeholder shell — the real UI is built in the next Phase 7 increment.
  // This smoke-tests that the $lib logic layer runs end-to-end in the browser.
  import { generate } from '$lib/logic/dsp/generate'

  const DEF =
    '(q==1)+(q==2)*.7+((q%5==0)*(5/q)^.4+(q%6==0)*(6/q)^.4)*1.3*(.4+.6*(.5+.5*sin(2*pi*y+q*3))^2)'
  const wt = generate(DEF, [], { seed: 0xc0ffee, frameCount: 64 })
</script>

<main class="wrap">
  <h1>FORMULA <span class="grad">LAB</span></h1>
  <p class="sub">logic core wired — frames: {wt.table.length}, spectral: {wt.isSpectral}</p>
</main>

<style>
  .wrap {
    max-width: 1060px;
    margin: 0 auto;
    padding: 40px 16px;
  }
  h1 {
    font-family: var(--disp);
    font-weight: 700;
    font-size: 24px;
    letter-spacing: 0.02em;
  }
  .grad {
    background: linear-gradient(90deg, #ff5cd0, #7c5cff, #4cc9f0);
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
  }
  .sub {
    color: var(--dim);
    font-family: var(--mono);
    font-size: 13px;
    margin-top: 8px;
  }
</style>
