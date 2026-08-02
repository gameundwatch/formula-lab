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

  // -2 = form hidden (show "add new" button); -1 = adding new; >=0 = editing
  let editIndex = $state(-2)
  let fName = $state('')
  let fTags = $state('')
  let fInsert = $state('')
  let formErr = $state('')
  let note = $state('')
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

  function flash(msg: string) {
    note = msg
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
        flash('Import failed: ' + res.msg)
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

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') close()
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if app.showSnippets}
  <div
    class="modal-overlay"
    style="display:flex"
    role="presentation"
    onmousedown={(e) => e.target === e.currentTarget && close()}
  >
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="snipModalTitle">
      <div class="modal-head">
        <span class="section-title" id="snipModalTitle">Snippet Dictionary</span>
        <div class="modal-head-actions">
          <button class="btn" data-testid="snippet-restore" onclick={askRestore}><i class="fa-solid fa-rotate-left"></i> Restore defaults</button>
          <button class="btn" data-testid="snippet-export" onclick={doExport}><i class="fa-solid fa-download"></i> Export</button>
          <button class="btn" onclick={() => importFile?.click()}><i class="fa-solid fa-upload"></i> Import</button>
          <input bind:this={importFile} data-testid="snippet-import" type="file" accept="application/json,.json" style="display:none" onchange={onImport} />
          <button class="modal-close" title="Close" onclick={close}><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
      <div class="modal-body" id="snippetsBody">
        {#if note}<div class="snip-import-note">{note}</div>{/if}

        {#if pendingRestore}
          <div class="snip-confirm" data-testid="snippet-restore-confirm">
            <span>
              Restore defaults: {pendingRestore.added} added, {pendingRestore.updated} overwritten.
              Your own edits to those names are lost.
            </span>
            <div class="snip-confirm-actions">
              <button class="btn" onclick={() => (pendingRestore = null)}>Cancel</button>
              <button class="btn primary" data-testid="snippet-restore-apply" onclick={applyRestore}>Restore</button>
            </div>
          </div>
        {/if}

        {#if editIndex === -2}
          <button class="btn snip-add-btn" data-testid="snippet-add" onclick={openAdd}><i class="fa-solid fa-plus"></i> Add a new snippet</button>
        {:else}
          <div class="snip-form">
            <div class="snip-field">
              <label for="snipName">Name</label>
              <input id="snipName" data-testid="snippet-name" type="text" placeholder="e.g. mytilt" bind:value={fName} />
            </div>
            <div class="snip-field">
              <label for="snipTags">Tags</label>
              <input id="snipTags" data-testid="snippet-tags" type="text" spellcheck="false" placeholder="e.g. filter motion" bind:value={fTags} />
            </div>
            <div class="snip-field snip-field-wide">
              <label for="snipInsert">Formula</label>
              <input id="snipInsert" data-testid="snippet-formula" type="text" spellcheck="false" placeholder="e.g. min(1,8/q)^.5" bind:value={fInsert} />
            </div>
            {#if formTags.length || allTags.length}
              <div class="snip-field snip-field-wide">
                <div class="snip-chips">
                  {#each formTags as t (t)}<span class="snip-chip on">{t}</span>{/each}
                  {#each allTags.filter((t) => !formTags.includes(t)) as t (t)}
                    <button class="snip-chip" onclick={() => toggleFormTag(t)}>+ {t}</button>
                  {/each}
                </div>
              </div>
            {/if}
            <div class="snip-form-actions">
              <button class="btn" onclick={cancelForm}>Cancel</button>
              <button class="btn primary" data-testid="snippet-save" onclick={save}>{editIndex >= 0 ? 'Update' : 'Add'}</button>
            </div>
            {#if formErr}<div class="snip-form-err">{formErr}</div>{/if}
          </div>
        {/if}

        {#if allTags.length}
          <div class="snip-chips snip-filter">
            {#each allTags as t (t)}
              <button class="snip-chip" class:on={picked.includes(t)} onclick={() => toggleFilter(t)}>{t}</button>
            {/each}
          </div>
        {/if}

        {#if !shown.length}
          <div class="modal-empty">{app.snippets.length ? 'No snippet matches those tags' : 'No snippets'}</div>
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
                <div class="snip-row-actions">
                  <button class="adv-btn snip-edit" title="Edit" onclick={() => openEdit(i)}><i class="fa-solid fa-pen"></i></button>
                  <button class="adv-btn adv-del snip-del" title="Delete" onclick={() => del(i)}><i class="fa-solid fa-xmark"></i></button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}
