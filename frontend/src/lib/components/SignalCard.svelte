<script lang="ts">
  import { DragDropProvider } from '@dnd-kit/svelte'
  import { Accessibility } from '@dnd-kit/dom'
  import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/dom'
  import type { ComponentProps } from 'svelte'
  import { app } from '$lib/state.svelte'
  import ArrowDownIcon from '@lucide/svelte/icons/arrow-down'
  import PlusIcon from '@lucide/svelte/icons/plus'
  import { Button } from '$lib/components/ui/button'
  import * as Card from '$lib/components/ui/card'
  import { Separator } from '$lib/components/ui/separator'
  import SpaceBadge from '$lib/components/kit/SpaceBadge.svelte'
  import Editor from './Editor.svelte'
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

  function at(id: unknown): string | undefined {
    const i = indexOfId(id)
    if (i < 0) return undefined
    return `${SPACE_LABEL[app.chain[i].type]} stage, position ${i + 1} of ${app.chain.length}`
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
    <span
      class="charcount-overlay"
      style={charCount > 100 ? 'color:var(--warn)' : ''}>{charCount} chars</span>
  </div>

  <Separator class="my-3" />

  <span class="section-title">Chain</span>

  <div id="chainList" class="chain-list" role="list">
    {#if !app.chain.length}
      <div class="chain-empty">Empty</div>
    {:else}
      <div class="chain-conn"><ArrowDownIcon class="size-3" /><span class="chain-conn-label">Base</span></div>
      <DragDropProvider {plugins} {onDragStart} {onDragOver} {onDragEnd}>
        {#each app.chain as stage, i (stage)}
          <ChainRow {stage} {i} isOpen={isStageOpen(i)} />
          <div class="chain-conn"><ArrowDownIcon class="size-3" />{#if i === app.chain.length - 1}<span class="chain-conn-label">Out</span>{/if}</div>
        {/each}
      </DragDropProvider>
    {/if}
  </div>

  <Button variant="outline" class="ghost-row mt-2 w-full justify-start border-dashed" onclick={() => app.addStage()}
    ><PlusIcon /> Add</Button
  >

  <div style="display:flex;gap:12px;align-items:baseline;margin-top:10px">
    <div id="err" style="flex:1;color:var(--error);font-family:var(--mono);font-size:12px">{app.error}</div>
  </div>
</Card.Root>
