<script lang="ts">
  import { untrack } from 'svelte'
  import { app } from '$lib/state.svelte'
  import {
    exportSnippets,
    type ImportResult,
    importSnippetsFromFile,
    normalizeTags,
    restoreDefaultSnippets,
  } from '$lib/services/snippet'
  import type { Snippet } from '$lib/types'
  import PenIcon from '@lucide/svelte/icons/pen'
  import PlusIcon from '@lucide/svelte/icons/plus'
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw'
  import DownloadIcon from '@lucide/svelte/icons/download'
  import UploadIcon from '@lucide/svelte/icons/upload'
  import XIcon from '@lucide/svelte/icons/x'
  import * as AlertDialog from '$lib/components/ui/alert-dialog'
  import { Button } from '$lib/components/ui/button'
  import * as Dialog from '$lib/components/ui/dialog'
  import { Input } from '$lib/components/ui/input'
  import Field from '$lib/components/kit/Field.svelte'
  import TagChip from '$lib/components/kit/TagChip.svelte'

  // -2 = form hidden (show "add new" button); -1 = adding new; >=0 = editing
  let editIndex = $state(-2)
  let fName = $state('')
  let fTags = $state('')
  let fInsert = $state('')
  let formErr = $state('')
  let note = $state('')
  let noteIsError = $state(false)
  let picked = $state<string[]>([])
  let pendingRestore = $state<ImportResult | null>(null)
  let importFile = $state<HTMLInputElement>()

  function persist() {
    app.persistSnippets()
  }

  function close() {
    app.showSnippets = false
    // a draft left behind would ride into the add form the next time this opens
    app.snippetDraft = ''
  }

  function openAdd() {
    editIndex = -1
    fName = ''
    fTags = ''
    fInsert = ''
    formErr = ''
  }
  function openEdit(i: number) {
    const s = app.snippets[i]
    editIndex = i
    fName = s.label
    fTags = (s.tags ?? []).join(' ')
    fInsert = s.insert
    formErr = ''
  }
  function cancelForm() {
    editIndex = -2
    formErr = ''
  }

  /** The filter lives here and nowhere else: it is neither persisted nor seeded
      from the EditTarget. `draft` is a dependency so that a second Shift+Alt+S,
      with the dictionary already open, re-arms the add form. */
  $effect(() => {
    const draft = app.snippetDraft
    if (!app.showSnippets) return
    untrack(() => {
      picked = []
      note = ''
      pendingRestore = null
      if (draft) {
        openAdd()
        fInsert = draft
      } else {
        editIndex = -2
      }
    })
  })

  // What will actually be saved. A tag the normalizer refuses is not an error;
  // its absence from the chips below the field is how the user is told.
  const formTags = $derived(normalizeTags(fTags.split(/[\s,]+/).filter(Boolean)))
  const allTags = $derived(
    [...new Set(app.snippets.flatMap((s) => s.tags ?? []))].sort((a, b) => a.localeCompare(b)),
  )
  const shown = $derived(
    app.snippets
      .map((_, i) => i)
      .filter((i) => picked.every((t) => app.snippets[i].tags?.includes(t))),
  )

  function toggleFilter(t: string) {
    picked = picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t]
  }
  function toggleFormTag(t: string) {
    fTags = (formTags.includes(t) ? formTags.filter((x) => x !== t) : [...formTags, t]).join(' ')
  }

  function save() {
    const name = fName.trim()
    if (!name) {
      formErr = 'Enter a name'
      return
    }
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
      formErr = 'Name must start with a letter and use only letters, digits and underscores'
      return
    }
    if (!fInsert.trim()) {
      formErr = 'Enter a formula'
      return
    }
    const dup = app.snippets.findIndex((s, idx) => s.label === name && idx !== editIndex)
    if (dup >= 0) {
      formErr = 'A snippet with that name already exists'
      return
    }
    const entry: Snippet = { label: name, insert: fInsert }
    if (formTags.length) entry.tags = formTags
    if (editIndex >= 0) app.snippets[editIndex] = entry
    else app.snippets.push(entry)
    persist()
    editIndex = -2
  }

  function del(i: number) {
    app.snippets.splice(i, 1)
    if (editIndex === i) editIndex = -2
    else if (editIndex > i) editIndex--
    picked = picked.filter((t) => allTags.includes(t))
    persist()
  }

  function flash(msg: string, isError = false) {
    note = msg
    noteIsError = isError
    setTimeout(() => (note = ''), 4000)
  }

  function doExport() {
    exportSnippets(app.snippets)
  }

  async function onImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const res = await importSnippetsFromFile(file, app.snippets)
      if (res.ok) {
        app.snippets = res.snippets
        persist()
        editIndex = -2
        flash(
          `Import done: ${res.added} added / ${res.updated} updated${res.skipped ? ` / ${res.skipped} skipped (invalid)` : ''}`,
        )
      } else {
        flash('Import failed: ' + res.msg, true)
      }
    }
    input.value = ''
  }

  // Restoring overwrites by name, so a default the user rewrote is lost — hence
  // the count first. A native confirm() would freeze browser automation.
  function askRestore() {
    pendingRestore = restoreDefaultSnippets(app.snippets)
  }
  function applyRestore() {
    const res = pendingRestore
    if (!res) return
    app.snippets = res.snippets
    pendingRestore = null
    editIndex = -2
    persist()
    flash(`Defaults restored: ${res.added} added / ${res.updated} overwritten`)
  }
</script>

<Dialog.Root open={app.showSnippets} onOpenChange={(open) => !open && close()}>
  <Dialog.Content class="modal flex max-h-[85vh] flex-col gap-3 sm:max-w-[720px]">
    <Dialog.Header class="modal-head flex-row items-center gap-2 pr-10">
      <Dialog.Title id="snipModalTitle">Snippets</Dialog.Title>
      <div class="modal-head-actions ml-auto flex gap-2">
        <Button variant="outline" size="sm" data-testid="snippet-restore" onclick={askRestore}><RotateCcwIcon /> Restore</Button>
        <Button variant="outline" size="sm" data-testid="snippet-export" onclick={doExport}><DownloadIcon /> Export</Button>
        <Button variant="outline" size="sm" onclick={() => importFile?.click()}><UploadIcon /> Import</Button>
        <input bind:this={importFile} data-testid="snippet-import" type="file" accept="application/json,.json" style="display:none" onchange={onImport} />
      </div>
    </Dialog.Header>
    <div class="modal-body flex flex-col gap-3 overflow-y-auto" id="snippetsBody">
      {#if note}<div class={['snip-import-note', noteIsError && 'err']} data-testid="snippet-import-note">{note}</div>{/if}

      {#if editIndex === -2}
        <Button variant="outline" class="snip-add-btn w-full justify-start border-dashed" data-testid="snippet-add" onclick={openAdd}><PlusIcon /> Add</Button>
      {:else}
        <div class="snip-form grid grid-cols-2 gap-3">
          <Field label="Name" id="snipName" density="form">
            <Input id="snipName" data-testid="snippet-name" type="text" placeholder="mytilt" bind:value={fName} />
          </Field>
          <Field label="Tags" id="snipTags" density="form">
            <Input id="snipTags" data-testid="snippet-tags" type="text" spellcheck="false" placeholder="filter motion" bind:value={fTags} />
          </Field>
          <Field label="Formula" id="snipInsert" density="form" class="col-span-2">
            <Input id="snipInsert" data-testid="snippet-formula" type="text" spellcheck="false" placeholder="min(1,8/q)^.5" bind:value={fInsert} />
          </Field>
          {#if formTags.length || allTags.length}
            <div class="snip-chips col-span-2 flex flex-wrap gap-1.5">
              {#each formTags as t (t)}<TagChip label={t} class="snip-chip" />{/each}
              {#each allTags.filter((t) => !formTags.includes(t)) as t (t)}
                <TagChip label={`+ ${t}`} pressed={false} onPressedChange={() => toggleFormTag(t)} class="snip-chip" />
              {/each}
            </div>
          {/if}
          <div class="snip-form-actions col-span-2 flex justify-end gap-2">
            <Button variant="outline" onclick={cancelForm}>Cancel</Button>
            <Button data-testid="snippet-save" onclick={save}>{editIndex >= 0 ? 'Update' : 'Add'}</Button>
          </div>
          {#if formErr}<div class="snip-form-err col-span-2">{formErr}</div>{/if}
        </div>
      {/if}

      {#if allTags.length}
        <div class="snip-chips snip-filter flex flex-wrap gap-1.5">
          {#each allTags as t (t)}
            <TagChip label={t} pressed={picked.includes(t)} onPressedChange={() => toggleFilter(t)} class="snip-chip" />
          {/each}
        </div>
      {/if}

      {#if !shown.length}
        <div class="modal-empty">Empty</div>
      {:else}
        <!-- Rows edit and delete only: the dictionary never inserts a formula.
             Keyed by label, not index — filtering makes the indices jump. -->
        <div class="snip-list">
          {#each shown as i (app.snippets[i].label)}
            <div class="snip-row" class:editing={i === editIndex}>
              <div class="snip-meta">
                <span class="snip-name">{app.snippets[i].label}</span>
                {#if app.snippets[i].tags?.length}
                  <span class="snip-row-tags">{app.snippets[i].tags?.join(' ')}</span>
                {/if}
              </div>
              <code class="snip-code">{app.snippets[i].insert}</code>
              <div class="snip-row-actions flex shrink-0 gap-1">
                <Button variant="outline" size="icon-sm" class="snip-edit" title="Edit" onclick={() => openEdit(i)}><PenIcon /></Button>
                <Button variant="destructive" size="icon-sm" class="snip-del" title="Delete" onclick={() => del(i)}><XIcon /></Button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>

<AlertDialog.Root open={pendingRestore !== null} onOpenChange={(open) => !open && (pendingRestore = null)}>
  <AlertDialog.Content data-testid="snippet-restore-confirm">
    <AlertDialog.Header>
      <AlertDialog.Title>Restore</AlertDialog.Title>
      <AlertDialog.Description>
        Restore defaults: {pendingRestore?.added ?? 0} added, {pendingRestore?.updated ?? 0} overwritten.
        Your own edits to those names are lost.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action data-testid="snippet-restore-apply" onclick={applyRestore}>Restore</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
