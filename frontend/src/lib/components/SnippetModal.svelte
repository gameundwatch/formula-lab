<script lang="ts">
  import { app } from '$lib/state.svelte'
  import type { Snippet, SnippetCategory } from '$lib/types'
  import { exportSnippetsJson, importSnippets, saveSnippets, SNIPPET_CATEGORIES } from '$lib/data/snippet-store'
  import { downloadText, readTextFile } from '$lib/data/file-io'

  // -2 = form hidden (show "add new" button); -1 = adding new; >=0 = editing
  let editIndex = $state(-2)
  let fName = $state('')
  let fCategory = $state<SnippetCategory>('spectrum')
  let fInsert = $state('')
  let formErr = $state('')
  let note = $state('')
  let importFile = $state<HTMLInputElement>()

  function persist() {
    saveSnippets(app.snippets)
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
      formErr = '名前を入力してください'
      return
    }
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
      formErr = '名前は英字で始まる英数字/アンダースコアのみ(補完で打てる形)'
      return
    }
    if (!fInsert.trim()) {
      formErr = '式を入力してください'
      return
    }
    const dup = app.snippets.findIndex((s, idx) => s.label === name && idx !== editIndex)
    if (dup >= 0) {
      formErr = '同名のスニペットが既にあります'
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
    downloadText(exportSnippetsJson(app.snippets), 'formula-lab-snippets.json')
  }

  async function onImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const res = importSnippets(await readTextFile(file), app.snippets)
      if (res.ok) {
        app.snippets = res.snippets
        persist()
        editIndex = -2
        note = `インポート完了: ${res.added}件追加 / ${res.updated}件更新${res.skipped ? ` / ${res.skipped}件スキップ(無効)` : ''}`
      } else {
        note = 'インポート失敗: ' + res.msg
      }
      setTimeout(() => (note = ''), 4000)
    }
    input.value = ''
  }

  // snippets grouped by category, preserving original indices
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
          <button class="btn" title="JSONに書き出す" onclick={doExport}><i class="fa-solid fa-download"></i> Export</button>
          <button class="btn" title="JSONから読み込む" onclick={() => importFile?.click()}><i class="fa-solid fa-upload"></i> Import</button>
          <input bind:this={importFile} type="file" accept="application/json,.json" style="display:none" onchange={onImport} />
          <button class="modal-close" title="閉じる" onclick={() => (app.showSnippets = false)}><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
      <div class="modal-body" id="snippetsBody">
        {#if note}<div class="snip-import-note">{note}</div>{/if}

        {#if editIndex === -2}
          <button class="btn snip-add-btn" onclick={openAdd}><i class="fa-solid fa-plus"></i> 新しいスニペットを追加</button>
        {:else}
          <div class="snip-form">
            <div class="snip-field">
              <label for="snipName">名前</label>
              <input id="snipName" type="text" placeholder="例: mytilt" bind:value={fName} />
            </div>
            <div class="snip-field">
              <label for="snipCategory">カテゴリ</label>
              <select id="snipCategory" bind:value={fCategory}>
                {#each SNIPPET_CATEGORIES as c (c)}<option value={c}>{c}</option>{/each}
              </select>
            </div>
            <div class="snip-field snip-field-wide">
              <label for="snipInsert">式</label>
              <input id="snipInsert" type="text" spellcheck="false" placeholder="例: min(1,8/q)^.5" bind:value={fInsert} />
            </div>
            <div class="snip-form-actions">
              <button class="btn" onclick={cancelForm}>キャンセル</button>
              <button class="btn primary" onclick={save}>{editIndex >= 0 ? '更新' : '追加'}</button>
            </div>
            {#if formErr}<div class="snip-form-err">{formErr}</div>{/if}
          </div>
        {/if}

        {#if !app.snippets.length}
          <div class="modal-empty">スニペットがありません。上のフォームから追加できます。</div>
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
                      <button class="adv-btn snip-edit" title="編集" onclick={() => openEdit(i)}><i class="fa-solid fa-pen"></i></button>
                      <button class="adv-btn adv-del snip-del" title="削除" onclick={() => del(i)}><i class="fa-solid fa-xmark"></i></button>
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
