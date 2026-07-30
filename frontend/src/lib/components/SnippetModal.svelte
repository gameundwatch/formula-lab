<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { SNIPPET_CATEGORIES, type Snippet, type SnippetCategory } from '$lib/types'
  import { exportSnippets, importSnippetsFromFile } from '$lib/services/snippet'

  // -2 = form hidden (show "add new" button); -1 = adding new; >=0 = editing
  let editIndex = $state(-2)
  let fName = $state('')
  let fCategory = $state<SnippetCategory>('spectrum')
  let fInsert = $state('')
  let formErr = $state('')
  let note = $state('')
  let importFile = $state<HTMLInputElement>()

  function persist() {
    app.persistSnippets()
  }

  function openAdd() {
    editIndex = -1
    fName = ''
    fCategory = 'spectrum'
    fInsert = ''
    formErr = ''
  }
  function openEdit(i: number) {
    const s = app.snippets[i]
    editIndex = i
    fName = s.label
    fCategory = s.category
    fInsert = s.insert
    formErr = ''
  }
  function cancelForm() {
    editIndex = -2
    formErr = ''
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
    const entry: Snippet = { label: name, category: fCategory, insert: fInsert }
    if (editIndex >= 0) {
      const old = app.snippets[editIndex]
      if (old.sel) entry.sel = old.sel
      if (old.caret != null) entry.caret = old.caret
      app.snippets[editIndex] = entry
    } else {
      app.snippets.push(entry)
    }
    persist()
    editIndex = -2
  }

  function del(i: number) {
    app.snippets.splice(i, 1)
    if (editIndex === i) editIndex = -2
    else if (editIndex > i) editIndex--
    persist()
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
        note = `Import done: ${res.added} added / ${res.updated} updated${res.skipped ? ` / ${res.skipped} skipped (invalid)` : ''}`
      } else {
        note = 'Import failed: ' + res.msg
      }
      setTimeout(() => (note = ''), 4000)
    }
    input.value = ''
  }

  const groups = $derived.by(() => {
    const byCat = new Map<string, number[]>()
    app.snippets.forEach((s, i) => {
      const c = s.category || 'spectrum'
      if (!byCat.has(c)) byCat.set(c, [])
      byCat.get(c)?.push(i)
    })
    const known = SNIPPET_CATEGORIES.filter((c) => byCat.has(c))
    const unknown = [...byCat.keys()].filter((c) => !SNIPPET_CATEGORIES.includes(c as SnippetCategory))
    return [...known, ...unknown].map((c) => ({ cat: c, indices: byCat.get(c) ?? [] }))
  })

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') app.showSnippets = false
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if app.showSnippets}
  <div
    class="modal-overlay"
    style="display:flex"
    role="presentation"
    onmousedown={(e) => e.target === e.currentTarget && (app.showSnippets = false)}
  >
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="snipModalTitle">
      <div class="modal-head">
        <span class="section-title" id="snipModalTitle">Snippet Dictionary</span>
        <div class="modal-head-actions">
          <button class="btn" onclick={doExport}><i class="fa-solid fa-download"></i> Export</button>
          <button class="btn" onclick={() => importFile?.click()}><i class="fa-solid fa-upload"></i> Import</button>
          <input bind:this={importFile} type="file" accept="application/json,.json" style="display:none" onchange={onImport} />
          <button class="modal-close" title="Close" onclick={() => (app.showSnippets = false)}><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
      <div class="modal-body" id="snippetsBody">
        {#if note}<div class="snip-import-note">{note}</div>{/if}

        {#if editIndex === -2}
          <button class="btn snip-add-btn" onclick={openAdd}><i class="fa-solid fa-plus"></i> Add a new snippet</button>
        {:else}
          <div class="snip-form">
            <div class="snip-field">
              <label for="snipName">Name</label>
              <input id="snipName" type="text" placeholder="e.g. mytilt" bind:value={fName} />
            </div>
            <div class="snip-field">
              <label for="snipCategory">Category</label>
              <select id="snipCategory" bind:value={fCategory}>
                {#each SNIPPET_CATEGORIES as c (c)}<option value={c}>{c}</option>{/each}
              </select>
            </div>
            <div class="snip-field snip-field-wide">
              <label for="snipInsert">Formula</label>
              <input id="snipInsert" type="text" spellcheck="false" placeholder="e.g. min(1,8/q)^.5" bind:value={fInsert} />
            </div>
            <div class="snip-form-actions">
              <button class="btn" onclick={cancelForm}>Cancel</button>
              <button class="btn primary" onclick={save}>{editIndex >= 0 ? 'Update' : 'Add'}</button>
            </div>
            {#if formErr}<div class="snip-form-err">{formErr}</div>{/if}
          </div>
        {/if}

        {#if !app.snippets.length}
          <div class="modal-empty">No snippets</div>
        {:else}
          {#each groups as group (group.cat)}
            <div class="snip-cat-group">
              <div class="snip-cat-head">{group.cat}</div>
              <div class="snip-list">
                {#each group.indices as i (i)}
                  <div class="snip-row" class:editing={i === editIndex}>
                    <div class="snip-meta"><span class="snip-name">{app.snippets[i].label}</span></div>
                    <code class="snip-code">{app.snippets[i].insert}</code>
                    <div class="snip-row-actions">
                      <button class="adv-btn snip-edit" title="Edit" onclick={() => openEdit(i)}><i class="fa-solid fa-pen"></i></button>
                      <button class="adv-btn adv-del snip-del" title="Delete" onclick={() => del(i)}><i class="fa-solid fa-xmark"></i></button>
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
{/if}
