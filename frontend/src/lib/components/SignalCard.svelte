<script lang="ts">
  import { DragDropProvider } from '@dnd-kit/svelte'
  import { Accessibility, DragDropManager, KeyboardSensor } from '@dnd-kit/dom'
  import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/dom'
  import { type ComponentProps, flushSync } from 'svelte'
  import { app } from '$lib/state.svelte'
  import ArrowDownIcon from '@lucide/svelte/icons/arrow-down'
  import PlusIcon from '@lucide/svelte/icons/plus'
  import { Button } from '$lib/components/ui/button'
  import * as Card from '$lib/components/ui/card'
  import { Separator } from '$lib/components/ui/separator'
  import SpaceBadge from '$lib/components/kit/SpaceBadge.svelte'
  import Editor from './Editor.svelte'
  import OutputModeSwitch from '$lib/components/kit/OutputModeSwitch.svelte'
  import { DEFAULT_OUT, defaultOutput } from '$lib/logic/dsp/generate'
  import ChainRow, { SPACE_LABEL, stageId } from './ChainRow.svelte'

  const isBaseOpen = $derived(app.editTarget.kind === 'base')
  function isStageOpen(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }

  type Provider = ComponentProps<typeof DragDropProvider>

  function indexOfId(id: unknown): number {
    return app.chain.findIndex((s) => stageId(s) === id)
  }
  let pickedUpFrom = -1

  const onDragStart: Provider['onDragStart'] = ({ operation }) => {
    pickedUpFrom = indexOfId(operation.source?.id)
    app.editTarget = { kind: 'none' }
  }
  const onDragOver: Provider['onDragOver'] = ({ operation: { source, target } }) => {
    const from = indexOfId(source?.id)
    const to = indexOfId(target?.id)
    if (from >= 0 && to >= 0 && from !== to) app.moveStage(from, to)
  }
  const onDragEnd: Provider['onDragEnd'] = ({ operation, canceled }) => {
    if (canceled) {
      const now = indexOfId(operation.source?.id)
      if (now >= 0 && pickedUpFrom >= 0) app.moveStage(now, pickedUpFrom)
    }
    pickedUpFrom = -1
  }

  function describe(i: number): string {
    return `${SPACE_LABEL[app.chain[i].type]} stage, position ${i + 1} of ${app.chain.length}`
  }
  function at(id: unknown): string | undefined {
    const i = indexOfId(id)
    return i < 0 ? undefined : describe(i)
  }
  const plugins: Provider['plugins'] = (defaults) =>
    defaults.map((p) =>
      p === Accessibility
        ? Accessibility.configure({
            announcements: {
              dragstart: ({ operation }: DragStartEvent) => {
                const where = at(operation.source?.id)
                return where && `Picked up ${where}.`
              },
              dragover: ({ operation }: DragOverEvent) => {
                const where = at(operation.source?.id)
                return where && `Moved to ${where}.`
              },
              dragend: ({ operation, canceled }: DragEndEvent) => {
                const where = at(operation.source?.id)
                if (!where) return undefined
                return canceled ? `Reorder cancelled. Back to ${where}.` : `Dropped at ${where}.`
              },
            },
          })
        : p,
    )
  // The pointer drags through dnd-kit; the keyboard is handled below instead. dnd-kit's
  // keyboard sensor steps by measured positions, and closing the editor on pick-up
  // moves every row, so its steps landed a row off.
  const sensors: Provider['sensors'] = (defaults) => defaults.filter((s) => s !== KeyboardSensor)
  // Built here with the plugins above: the provider's own manager starts with the
  // default announcements and keeps them even when other plugins are passed later.
  const manager = new DragDropManager({ plugins, sensors })

  // Keyboard reorder on a row's grip: Space or Enter picks up and drops, the arrow keys
  // move one row, Escape puts it back.
  let lifted = $state<{ from: number; now: number } | null>(null)
  let keyboardStatus = $state('')

  function focusGrip(i: number) {
    flushSync()
    document.querySelectorAll<HTMLElement>('#chainList .drag-handle')[i]?.focus()
  }

  function onGripKey(e: KeyboardEvent, i: number) {
    const pick = e.key === ' ' || e.key === 'Enter'
    if (!lifted) {
      if (!pick) return
      e.preventDefault()
      lifted = { from: i, now: i }
      app.editTarget = { kind: 'none' }
      keyboardStatus = `Picked up ${describe(i)}.`
      focusGrip(i)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const to = lifted.now + (e.key === 'ArrowDown' ? 1 : -1)
      if (to < 0 || to >= app.chain.length) return
      app.moveStage(lifted.now, to)
      lifted.now = to
      keyboardStatus = `Moved to ${describe(to)}.`
      focusGrip(to)
    } else if (pick) {
      e.preventDefault()
      keyboardStatus = `Dropped at ${describe(lifted.now)}.`
      lifted = null
    } else if (e.key === 'Escape') {
      e.preventDefault()
      const { from, now } = lifted
      app.moveStage(now, from)
      keyboardStatus = `Reorder cancelled. Back to ${describe(from)}.`
      lifted = null
      focusGrip(from)
    }
  }

  const charCount = $derived(app.canonicalBase.trim().length)
</script>

<Card.Root class="signal-card mt-3.5 gap-0 p-3.5">
  <span class="section-title">Base</span>

  <div class="summary-row" class:open={isBaseOpen}>
    <span class="row-lead">
      <SpaceBadge space={app.baseSpace} label="Base" class="summary-badge" />
    </span>
    <Editor
      value={app.base}
      vars={app.varsFor(app.baseSpace, true)}
      space={app.baseSpace}
      isOpen={isBaseOpen}
      oninput={(v) => app.setBaseSrc(v)}
      onopen={() => {
        app.editTarget = { kind: 'base' }
      }}
    />
    <div class="chain-ops">
      <span class="charcount" style={charCount > 100 ? 'color:var(--warn)' : ''}>{charCount} chars</span>
      <OutputModeSwitch
        value={app.output.base ?? defaultOutput(app.baseSpace)}
        space={app.baseSpace}
        onchange={(mode) => app.setBaseOutput(mode)}
        data-testid="base-output"
      />
    </div>
  </div>

  <Separator class="my-3" />

  <span class="section-title">Chain</span>

  <div id="chainList" class="chain-list" role="list">
    {#if !app.chain.length}
      <div class="chain-empty">Empty</div>
    {:else}
      <div class="chain-conn"><ArrowDownIcon class="size-3" /><span class="chain-conn-label">Base</span></div>
      <DragDropProvider {manager} {plugins} {sensors} {onDragStart} {onDragOver} {onDragEnd}>
        {#each app.chain as stage, i (stage)}
          <ChainRow
            {stage}
            {i}
            isOpen={isStageOpen(i)}
            isLifted={lifted?.now === i}
            ongripkey={(e) => onGripKey(e, i)}
          />
          {#if i < app.chain.length - 1}<div class="chain-conn"><ArrowDownIcon class="size-3" /></div>{/if}
        {/each}
      </DragDropProvider>
    {/if}
  </div>
  <div class="chain-out" data-testid="out-row">
    <ArrowDownIcon class="size-3" /><span class="chain-conn-label">Out</span>
    <OutputModeSwitch
      value={app.output.out ?? DEFAULT_OUT}
      space="out"
      modes={['clamp', 'normalize']}
      onchange={(mode) => {
        if (mode !== 'raw') app.setOutOutput(mode)
      }}
      data-testid="out-output"
    />
  </div>
  <div class="sr-only" aria-live="assertive" data-testid="reorder-status">{keyboardStatus}</div>

  <Button variant="outline" class="ghost-row mt-2 w-full justify-start" onclick={() => app.addStage()}
    ><PlusIcon /> Add</Button
  >

  <div style="display:flex;gap:12px;align-items:baseline;margin-top:10px">
    <div id="err" style="flex:1;color:var(--error);font-family:var(--mono);font-size:12px">{app.error}</div>
  </div>
  {#if app.serumNotes.length}
    <ul class="mt-1 font-(family-name:--mono) text-(length:--text-label) text-(--warn)" data-testid="serum-notes">
      {#each app.serumNotes as note (note)}<li>{note}</li>{/each}
    </ul>
  {/if}
</Card.Root>
