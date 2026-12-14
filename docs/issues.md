# 課題と後回し事項(Issues & deferred work)

既知の問題と、意図的に後回しにした改善の台帳。**h2p 移行中は第一原則により挙動を
変えない**ため、ここに積んだ項目は原則 **引き渡し後(CLAUDE.md 統治下)** で着手する。
移行はこれらを直接解決しないが、**着手が安くなる「継ぎ目」を用意する**(各エントリの
"provisioned seams" 参照)。

記法: 1エントリ = 1見出し。`status: deferred | in-progress | done`。追記していく。

---

## Priority: high

### ISSUE-001 — Play 中の高速スクラブでオーディオが途切れる
- **symptom**: 数値スクラブ(Alt+ドラッグ)等で値を高速に変えながら再生すると、Play 音が
  プチッと途切れる。
- **repro**: Play 中に Base/Chain の数値をドラッグで連続的に動かす。
- **root cause(FFT の速さではない)**: **メインスレッド競合**。
  1. 試聴音を作る `ScriptProcessorNode.onaudioprocess` が **メインスレッド**で回る(非推奨API)。
  2. スクラブのたび 再コンパイル → `generate()`(最大 256×2048 + 複数FFT)を **メインスレッドで同期実行**。
  3. generate が数十ms 走る間にオーディオコールバックが starve → バッファ枯渇(underrun)。
     2048サンプル ≈ 44.1kHz で約46ms なので 20–40ms のブロックで一発枯渇圏。
  4. ドラッグ中は pointermove ごとに毎回フル再生成(スロットル無し)。
- **why NOT a DSP library (dsp.js 等)**: 置換できるのは FFT だけで、generate がメイン
  スレッドを塞ぐ構造は不変 → 途切れは残る。dsp.js は未メンテ・型なし・同等 radix-2 で
  速度差も小さく、差し替えると DSP パリティ(忠実性)が崩れるだけ。棄却。
- **proposed fix(軽量化ではなくスレッド分離。効く順)**:
  1. **AudioWorklet 化(最有効)**: オーディオを専用スレッドへ。メインが詰まっても無音断
     しない。新テーブルは postMessage の transfer で渡し、**届くまで旧テーブルで鳴らし
     続ける**(ドロップアウト無し・変化の可聴まで僅かな遅延のみ)。
  2. **`generate()` を Web Worker へ**: 重い計算をメインから退避(純関数+Float32Array
     出力なので transferable で移せる)。
  3. **スクラブのスロットル/コアレス**: pointermove を requestAnimationFrame 単位に間引く
     (ドラッグ中は低フレーム数で暫定→離してフル、も可)。
- **provisioned seams (migration が用意)**:
  - `generate()` を framework 非依存の純 TS + Float32Array 出力で実装 → **Worker 化がそのまま可能**。
  - 音エンジン `WavetablePlayer` を data-access 層に隔離 → **AudioWorklet 差し替えが UI/logic を触らず可能**。
- **scope**: 引き渡し後(挙動改善 = 第一原則の対象外)。h2p 決定 = **A(忠実再現、後で修正)**。
- **priority**: high(実用体感に直結)
- **decision**: [`playback-runs-in-audioworklet`](codifier/index.html#playback-runs-in-audioworklet)(v0.2.0 で fix#1 のみ着手。
  fix#2 の Worker 化・fix#3 のスロットルは含めない)
- **完了条件**: behavior-checklist の項目41(再生中の Alt+ドラッグで音が途切れない)。
- **2026-12-09**: 項目41 をユーザーが手で確認済みと記録(確認した日は不明)。
- **status**: done(v0.2.0)

---

## Priority: medium

### ISSUE-002 — Safari で試聴が鳴らない(ScriptProcessorNode)★要 AudioWorklet
- **symptom**: Safari(WebKit)で ▶Play しても**音が出ない**。Chrome/Chromium 系は
  正常。(2026-07-23 確認、実機テスト by user)
- **root cause**: Safari の **ScriptProcessorNode(非推奨API)が不安定**で、
  onaudioprocess が発火しない/無音になるケースがある。以下の定番対策を投入したが
  **Safari では解決せず**:
  1. `resume()` をジェスチャ内で呼び await(→ Chrome は改善)
  2. 音声グラフをジェスチャ内で同期生成(await 前)
  3. 無音1フレーム BufferSource による unlock
  Chrome ではいずれも有効だが、Safari は ScriptProcessorNode 自体が要因のため
  これらでは根治しない。
- **fix(確実な解決)**: **AudioWorklet へ移行**(ISSUE-001 の fix#1 と同一)。
  AudioWorklet は Safari でも安定動作し、再生途切れ(ISSUE-001)も同時に解消する。
- **note**: 元本 `origin/formula_lab.html` も同じ ScriptProcessorNode を使うため、
  この Safari 制約は**元本と共通(移行による退行ではない)**と考えられる。
- **scope**: 引き渡し後(音エンジンの実装変更)。現状 Chrome 系で動作。
- **priority**: high(Safari サポートのブロッカー)
- **decision**: [`playback-runs-in-audioworklet`](codifier/index.html#playback-runs-in-audioworklet)
- **完了条件**: behavior-checklist の項目22。**CI では検証不能** — 実機の Safari で
  `pnpm build && pnpm preview --host` を踏むまで done にしない。
- **2026-07-30(v0.5.1)**: macOS ローカルで `playwright test --project=webkit` を実行。
  **通った** — `e2e/audio-worklet.spec.ts`(Play を実クリック → `addModule` 成功 →
  `AudioWorkletNode` 生成 → `AudioContext.state === 'running'`、同一オリジンの失敗
  レスポンス・console error なし)。import/reload の2本も green、export の2本は
  blob download が WebKit で不安定なため skip。
  ただし **Playwright の WebKit は Safari そのものではない**(エンジンビルド。ヘッドレスは
  無音出力なので「鳴ったか」は assert できない)。上の完了条件はそのまま残す。
- **2026-12-09**: 項目22 を実機の Safari でユーザーが確認済みと記録(確認した日は不明)。
- **status**: done(v0.2.0。AudioWorklet 移行で ISSUE-001 と同時解決)

### ISSUE-003 — CSP: `new Function` は `unsafe-eval` を要求
- 数式は codegen(`new Function`)で評価。高速だが公開Web で CSP `script-src 'unsafe-eval'`
  が必要 → XSS 防御が一段弱い(eval対象は検証済みAST生成物なので実害は限定的)。
- **option**: CSP を厳格化したい場合、クロージャツリー型インタプリタ(eval不使用・数倍遅い)へ。
- **status**: deferred(現状は `new Function` 維持)

### ISSUE-004 — i18n: 文字列は日本語ハードコード
- 移行では「文字列外部化の readiness」までが範囲。翻訳カタログ + 言語切替UI は機能なので未実装。
- **決着(v0.5.0)**: **won't-do**。i18n はやらない。音楽機材で英語以外の表記をする慣例が
  薄く、UI 上の国際化に価値がないため。代わりに **UI から日本語を全廃し、英語をベタ書き**した
  (翻訳カタログも `t()` も作らない — 言語が1つならインダイレクションが増えるだけ)。
  footer のヘルプ5行は、利用者がその内容を理解している前提で足りるため撤去した。
  `frontend/src` は UI 文字列もコメントも英語だが、これは規約であって CI 検査は置かない。
  v0.5.0 で足した日本語混入 grep は v0.6.0 で撤去した。英語化が完遂した時点で見張るべき
  戻りが乏しく、また UI 文字列とコメントを区別できないため、名前に反してソース全体を
  取り締まる検査になっていたため。
- **残った将来機能**: Reference ドック / README の英語化 → `docs/milestones/unassigned.md`
- **status**: done(v0.5.0)

---

## Priority: low

### ISSUE-005 — CDN(フォント/アイコン)のセルフホスト
- Google Fonts / Font Awesome を CDN 取得。オフライン/プライバシー/可用性の観点でセルフホスト検討余地。
- **解決(v0.8.0)**: アイコンは段6で Font Awesome をやめて lucide(バンドル)にした。フォントは
  `@fontsource-variable` の3書体(Unbounded・Space Grotesk・JetBrains Mono)をアプリと一緒に配り、
  Google Fonts の CDN をやめた。「処理が重くない方」を測って決めた: 通信量はほぼ同じ(CDN 114KB /
  セルフホスト 111KB)、150ms の遅延をかけた読み込み完了は CDN 855ms / セルフホスト 828ms(中央値)、
  最初の描画は同じ。外部への接続(googleapis・gstatic)がなくなる。使っていなかった Geist も外した。
- **status**: done(v0.8.0)

### ISSUE-006 — import バリデーションの Zod 化
- 現状は手書きバリデータで十分。import/信頼境界が増えたら Zod 導入を検討。
- **status**: deferred

### ISSUE-007 — レスポンシブ/モバイル対応
- 現状デスクトップ前提レイアウト。モバイル拡張は未対応(機能追加として後日)。
- **status**: deferred

### ISSUE-008 — Snippet dictionary のカテゴリ分けの再設計
- 現行カテゴリ: `basic / spectrum / modulator / additive / q-map / phase`
  (`SNIPPET_CATEGORIES`、`frontend/src/lib/data/snippet-store.ts`)。
- 課題: 分類の粒度・命名が実運用と噛み合っていない。例)`modulator` は
  `SNIPPET_CATEGORIES` に定義があるが `DEFAULT_SNIPPETS` に該当項目がなく実質未使用。
  spectrum / additive / q-map の線引きも曖昧で、ユーザーが目的から探しにくい。
- **解決(v0.6.0)**: 体系を作り直すのではなく、**カテゴリという軸を廃止**して自由タグ
  (`Snippet.tags`)に置き換えた。固定 enum は用途を6つに決め打つ道具で、用途はユーザー
  ごとに違うため。旧値は変換せず読み込み時に捨てる(ストレージキーは据え置き)。
  代替として自明に見える「導出できる変数空間で分類する」案を採らなかった理由は
  [`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags)。
- **status**: done(v0.6.0)

### ISSUE-009 — 補完がスニペットを変数空間で絞らない
- 症状: `autocomplete.svelte.ts` の `refresh()` は**変数**を EditTarget の `vars` で
  絞る一方、**スニペットは素通し**する(コメントにも "functions, consts and snippets
  remain")。結果、Wave 段を編集中に `q` は候補から消えるのに、本体が
  `min(1,8/q)^.5` のスニペットは勧められる。挿入すればパースエラーになる。
- 挿入面は補完ポップアップだけなので、**空間違いが実際に噛むのはここだけ**。
- 修正: 空間は `getFormulaSpace` で導出でき、Base 不可は `in` の有無で分かる
  ([`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags))。`refresh()` の filter に1条件足せば塞がる。
- **なぜ v0.6.0 でやらなかったか**: 分類の作り直しとは別の挙動変更で、同じ版に混ぜると
  1つの diff が2つの主張をすることになるため。
- **priority**: low
- **status**: deferred

---

## Roadmap-level(機能: 別枠。CLAUDE.md のロードマップと連動)
- クラウド保存 / アカウント / スニペット共有サーバ: 追加時は data-access 層の継ぎ目が
  差し替え点(mock backend への昇格)。h2p スコープ外。
