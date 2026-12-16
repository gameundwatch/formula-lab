# CLAUDE.md — Formula Lab

このファイルはプロジェクト全体の**統治ドキュメント**。移行後の開発はここが定める
規律に従う。設計判断の詳細は `docs/` を、既知の課題は `docs/issues.md`
を参照。

Formula Lab は HTML プロトタイプから h2p(html-to-project)で移行された。**機能は
一切変えず**、非機能要件(構造・保守性・拡張性・テスト容易性)を整えた状態。~~移行の
決定記録は `.h2p-archive/` に残る。~~

---

## 1. 目的と哲学(Purpose & philosophy)

- **なぜ作るか**: **Serum 2 の Formula 文字入力を拡張し、可用性を上げた外部エディタ**。
  Serum 内蔵 Formula 欄の貧弱な入力体験(文字数上限・ハイライト/補完/可視化/試聴/段積み
  なし)を、上限のない編集面・シンタックスハイライト/整形/補完/数値スクラブ・波形/
  スペクトル/位相/3D俯瞰の可視化・Web Audio 試聴・Chain 段積み・スニペット辞典・
  プリセット共有で拡張し、Serum が読める形式(clm 付き `.wav` / Image用 `.png`)で
  書き出す。
- **利用者**: 公開Webアプリ。Serum 2 ユーザーで数式表現(倍音・加算合成・FFT・位相)に
  抵抗のない層。ロールは単一。**UI は英語**(v0.5.0 で日本語を全廃。i18n はやらない —
  音楽機材で英語以外の表記をする慣例が薄いため。ISSUE-004 は won't-do でクローズ)。
  開発ドキュメント(このファイル・`docs/`・`README.md`)は日本語。日英の二重管理は
  一時的にやめている(用語台帳 `.claude/lexicon/terms.csv` とその運用規則 `docs/ubiquitous.md` のみ英語正準)。

### 開発の優先順位(何を守り、何を犠牲にするか)
1. **DSP 忠実性が最優先**。生成波形/スペクトル/位相/エクスポートバイトが Serum 互換で
   正しいこと。これがツールの存在理由。出力を変える変更は**パリティテスト**
   (`src/lib/logic/dsp/generate.parity.test.ts`)を必ず通す。
2. **レイヤ分離**。logic 層は framework 非依存 TS + 単体テスト、UI は Svelte シェル、
   data-access がシリアライズ/永続化を独占。
3. **見た目・挙動の忠実性**(移行時に確立)。
4. **トークン優先・契約は一点・二重管理なし**。
- 犠牲にするもの: 早すぎる機能・投機的抽象・重い依存(YAGNI)。

---

## 2. アーキテクチャ(Architecture)

frontend 単体(backend なし)。**3層 + 一方向依存 + 依存ゼロの純粋コア**。詳細図は
`docs/architecture.md`(Mermaid 4図)、決定記録は [`ui-reaches-data-through-services`](docs/codifier/index.html#ui-reaches-data-through-services)。

```
state 層     src/App.svelte / components/ / render/ / state.svelte.ts
   ↓   ↑ 戻り値のみ
services 層  src/lib/services/  — 副作用ありの合成。data/ への唯一の入口
   ↓
data 層      src/lib/data/      — localStorage / file / clipboard / Web Audio / シリアライズ

logic/ ・ types/ = 依存ゼロの純粋コア。どの層からでも参照可(層ではない)
```

- **上層から `data/` を直接 import しない**。`services/` を通す。例外は2つだけ:
  ① `WavetablePlayer` のインスタンス(`app` の getter を渡すため App.svelte が保持)
  ② store の永続化メソッド(`persist()` / `persistSnippets()`) — 自分の状態の書き出しに限る。
- **`services/` は `app` を import しない**。引数と戻り値のみ = framework 非依存。
- **UI はシリアライズ形式を一切知らない**。JSON / base64url / localStorage に触れるのは
  **data 層だけ**(`src/lib/data/preset.ts` 他)。将来クラウド保存にするなら
  `preset.ts` / `snippet-store.ts` の差し替え1点で済む(継ぎ目)。
  → **純粋なシリアライザも `data/` に置く**。純粋性より継ぎ目の一体性を優先する
  (形式と I/O はクラウド化で一緒に替わる)。[`serializers-live-in-data`](docs/codifier/index.html#serializers-live-in-data)。
- **`logic/` は「ドメイン計算の純粋コア」**(parser/compiler/DSP/format/completion)。
  「純粋なもの全部」ではない。
- **型と状態の分離**: 永続化・交換される形(`Preset`/`Stage`/`Snippet`)は契約(型)。
  `Wavetable` は派生実行時データで**永続化しない**(状態)。混ぜない。
- **DSP コアは framework 非依存**。`src/lib/logic/dsp/generate.ts` は純関数
  (seed/frameCount を引数、Float32Array 出力)。将来 Web Worker へオフロード可能
  (性能の継ぎ目、issues.md ISSUE-001)。

### ディレクトリ(frontend/src/lib)
- `logic/` — 純ロジック(Svelte を import しない): `formula/`(language・parser/compiler)、
  `dsp/`(fft・rand・generate・chroma・`playback`)、`format`、`completion`、`serum-export`。
- `services/` — ユースケース(合成): `preset`(save/load/share/初期状態解決)、
  `wavetable-export`、`snippet`。`app` を import しない。
- `data/` — data-access: `preset`(シリアライザ+作業状態)、`share-link`、`file-io`、
  `clipboard`、`snippet-store`、`player.svelte.ts`(Web Audio)、
  `wavetable-processor.ts`(AudioWorklet、`vite.worklet.config.ts` で事前ビルド)。
- `components/` — Svelte UI(App/SignalCard/Editor/各View/SnippetModal/…)。
- `render/` — UI 補助(canvas 描画 `draw.ts`、`number-scrub`、`caret`、`autocomplete`)。
- `state.svelte.ts` — Svelte 5 runes の単一ストア(domain/runtime/ui 状態、派生 Wavetable)。
- `types/` — ドメイン型。

---

## 3. 技術スタックと「入れなかったもの」(Tech stack)

採用: **TypeScript(strict)/ Vite(素 Svelte+Vite、SvelteKit ではない)/ Svelte 5(runes)
/ Tailwind v4 / shadcn-svelte(後述)/ Vitest / Playwright(E2E、CI は Chromium)/
Biome / pnpm**。CSR/SPA・静的ホスティング。
詳細と根拠は `docs/tech-stack.md`。

**意図的に入れていないもの(将来、無駄に足さないこと)**:
- **Router** — 単一ページ。ルート無し。URLハッシュは共有プリセット運搬のみ。
- **専用状態管理ライブラリ(Zustand/Jotai等)** — 共有状態は小規模。Svelte runes で十分。
- **重量 UI ライブラリ(MUI等)** — Canvas/Audio/Editor に無力。
- **ネットワークライブラリ(axios/TanStack Query)** — backend なし・fetch ゼロ。
- **SSR/メタフレームワーク(Next/Nuxt/SvelteKit-SSR)** — 純クライアントツール。
- **DSP ライブラリ / wasm** — 自作実装をパリティテストでロック。置換は禁物。
- **Zod** — import の信頼境界は小さく手書きバリデータで足りる(必要になったら再検討)。

> **shadcn-svelte** はスタックに含むが init は未実施(再現は bespoke CSS)。カラーテーマ・
> ボタン等コンポーネントの**見た目変更タスク時**に `pnpm dlx shadcn-svelte@latest init`
> して導入する(`docs/tech-stack.md` の Scaffold commands 参照)。

---

## 4. 開発ワークフロー(Workflow)

ソロ・長期成長前提。詳細は `docs/workflow.md`。
- `main` は常時リリース可能で、直接コミットしない。変更は種別付きのブランチ
  (`RULES.md`「Git」)、セルフレビュー(PR必須にしない)。
- 変更ごとに **`pnpm check`(型)+ `pnpm lint`(Biome)+ `pnpm test`(Vitest)** を green に。
  ブラウザ経路(worklet/ダウンロード/import/リロード)を触ったら **`pnpm test:e2e`** も。
- push で CI(typecheck/biome/test/e2e)を回す。
- **版は SemVer 2.0.0**。公開 API の宣言と上げ方は `docs/workflow.md`
  「バージョニング」、仕様の原文は `docs/semver.md`。
- logic 層は単体テスト、可能なら origin 出力パリティで DSP 忠実性を担保。UI は
  振る舞い(`docs/behavior-checklist.md` の41項目)で確認。
- **ランナー2つの線引き**: 純関数と state の単体 = Vitest / ブラウザでしか壊れない経路
  = Playwright(`frontend/e2e/`)。[`test-runner-split`](docs/codifier/index.html#test-runner-split)。

---

## 5. 不可侵の設計原則(Inviolable principles)

- **契約の正準は一箇所**。`Preset`/`Stage`/`Snippet` の形は `src/lib/types/` が源。
  シリアライズを知るのは data-access 層のみ。**UI に契約を持ち込まない**。
- **レイヤを混ぜない**。logic に Svelte/DOM を import しない(`data/` は継ぎ目を
  UI から観測させる必要がある場合に限り runes 可 — `*.svelte.ts`)。UI にネットワーク/
  永続化ロジックを書かない。**上層から `data/` を直接 import しない**(§2 の例外2つを除く)。
- **命名は用語台帳に従う**(`.claude/lexicon/terms.csv` — 英語正準の単一ソース。概念↔英語識別子。
  `lexicon` スキルで読み書きする)。運用規則は `docs/ubiquitous.md`。**新概念は使う前に台帳へ登録**。既存語の改名は
  設計変更(慎重に)。
  - 注意: 段の **PhaserStage**(`type:'phaser'`)と倍音の **phase**(量)を識別子で区別。
- **コンポーネントに16進の色を直書きしない**。色は `app.css` の CSS 変数(テーマ)を参照する。
- **DSP を変えたらパリティテスト**。出力が1bitでも変わる変更は意図的な場合のみ、テストを
  更新した上で行う。**出力の正準は Node 側の `generate.parity.test.ts` のみ** —
  ブラウザ側(Playwright)は健全性しか見ない。**ブラウザ側の不一致で `generate.ts` を
  触ってはいけない**([`browser-dsp-checked-for-sanity`](docs/codifier/index.html#browser-dsp-checked-for-sanity))。
- **機能追加と再現の区別**。移行は機能を変えていない。新機能は別途、この CLAUDE.md の
  規律下で。

---

## 6. 起動と開発手順(Startup)

```bash
cd frontend
pnpm install
pnpm dev        # 開発サーバ(http://localhost:5173)
pnpm build      # 本番ビルド(dist/)
pnpm check      # 型チェック(svelte-check + tsc)
pnpm test       # Vitest(DSP パリティ含む)
pnpm test:e2e   # Playwright(Chromium。build + preview を自動起動)
pnpm lint       # Biome
pnpm format     # Biome 自動整形
```

- WebKit / Firefox は CI に置かず、リリース前にローカルで:
  `pnpm exec playwright test --project=webkit`([`webkit-runs-locally`](docs/codifier/index.html#webkit-runs-locally))。

- Node 22 系 / pnpm 10 系で確認済み。
- 静的ホスティング前提。デプロイは引き渡し後の作業(この CLAUDE.md 下で)。

---

## 7. 既知の課題(Known issues)

技術課題・後回し事項は **`docs/issues.md`** に集約。特筆:
- 未解決: CSP の `unsafe-eval`(ISSUE-003)、Zod 化
  (ISSUE-006)、レスポンシブ(ISSUE-007)、補完がスニペットを変数空間で絞らない
  (ISSUE-009)。
- 解決済み: フォントとアイコンの CDN(ISSUE-005)は v0.8.0 でアプリと一緒に配るようにした。
- 解決済み: 試聴の途切れと Safari 無音(ISSUE-001/002)は v0.2.0 の AudioWorklet 化で
  done。音エンジンは `src/lib/data/player.svelte.ts` に隔離されている。スニペット分類の
  再設計(ISSUE-008)は v0.6.0 で done。
  (i18n = ISSUE-004 は v0.5.0 で won't-do クローズ。UI は英語ベタ書きで、翻訳カタログも
  言語切替も作らない。`frontend/src` は UI 文字列もコメントも英語 — 規約であって CI 検査は
  置かない。v0.5.0 で入れた日本語混入 grep は v0.6.0 で撤去した:
  英語化が完遂した時点で戻りを見張る意味が薄く、コードのコメントまで巻き込む検査だった)

---

## 参照
- 設計記録: **`docs/`(日本語)**
  — architecture / requirements / tech-stack / workflow / behavior-checklist。
  用語台帳 `.claude/lexicon/terms.csv` は英語正準の単一ソース。運用規則は `docs/ubiquitous.md`。
- 決定の記録: **`docs/codifier/`**(`articles.yaml` がデータ、`index.html` が閲覧用)。
  決定は1行の記事として置き、`index.html#<id>` で参照する(旧 `docs/adr/` は codifier に移して削除)。
- 課題台帳: `docs/issues.md`
- 移行の決定記録: `.h2p-archive/`
- 元本(凍結): `origin/`
