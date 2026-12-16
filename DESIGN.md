# Formula Lab Design Specification

## 5W1H

| | |
|---|---|
| WHAT | Serum 2 の Formula 入力を拡張する数式ウェーブテーブル・エディタ |
| WHY | Serum 内蔵 Formula 欄の入力体験(文字数上限・ハイライト/補完/可視化/試聴/段積みなし)を補う |
| WHO | Serum 2 ユーザー(倍音・加算合成・FFT・位相に抵抗のない層)。ロールは単一 |
| WHEN | v0.9.0 リリース済み → v0.10.0(Assignment)実装済み |
| WHERE | ブラウザ(CSR/SPA・静的ホスティング)。backend なし |
| HOW | Svelte 5 + Vite + TypeScript。式 → 自作パーサ/DSP → Serum 形式(clm 付き `.wav` / `.png`)で書き出す |

詳細: `CLAUDE.md`(統治)/ `docs/requirements.md`(要件)/ `docs/tech-stack.md`(採用と不採用)

## Architecture

```
 state 層    App.svelte / components/ / render/ / state.svelte.ts
   │  ▲ 戻り値のみ
   ▼  │
 services 層 services/   ── data/ への唯一の入口。app を import しない
   │
   ▼
 data 層     data/       ── localStorage / file / clipboard / Web Audio / シリアライズ

 logic/ ・ types/ ── 依存ゼロの純粋コア。どの層からでも参照可(層ではない)
```

例外2つ(上層が data/ を直接触る): `WavetablePlayer` の保持 / store の `persist()`。
根拠: [`ui-reaches-data-through-services`](docs/codifier/index.html#ui-reaches-data-through-services)。図の詳細: `docs/architecture.md`

## Signal Model

```
 Base 式 ──▶ Chain(段を順に適用)──────────────▶ Wavetable(派生・永続化しない)
  F(x)        Wave段 F(x) ─ Spectrum段 A(q) ─ Phase段 Φ(p)        │
                                                                 ├─▶ 可視化(Wave / Spectrum / Phase / Table)
                                                                 ├─▶ 試聴(AudioWorklet、main → worklet の一方向)
                                                                 └─▶ 書き出し(.wav clm / .png)
```

| Property | Value |
|---|---|
| 1フレームの点数 N | 2048 |
| スペクトル bin 数 | 512(Serum 実装は 1024 の疑い → U-8) |
| フレーム数 | 1 / 16 / 64 / 128 / 256 |
| 変数空間 | `wave` / `spectrum` / `phase`。式のテキストから導出([`formula-space-derived-not-declared`](docs/codifier/index.html#formula-space-derived-not-declared)) |
| 計算精度 | double で計算、`Float32Array` に格納(Serum は float32 → U-6) |
| 出力の正準 | Node のパリティテスト `generate.parity.test.ts` のみ([`node-parity-test-defines-output`](docs/codifier/index.html#node-parity-test-defines-output)) |
| 公開 API | 保存データ / 式の言語 / 書き出し形式(`docs/workflow.md`「バージョニング」) |

## Module Map

### Current(v0.6.0)

```
frontend/src/
├── App.svelte          ルート。ヘッダー / Preview・Export / SignalCard / 可視化
├── state.svelte.ts     runes の単一ストア(domain / runtime / ui、派生 Wavetable)
└── lib/
    ├── types/index.ts  契約型 Preset / Stage / Snippet / FormulaSpace / Frame
    ├── logic/          formula/(language・parser)/ dsp/(fft・rand・generate・chroma・playback)
    │                   format / completion / serum-export
    ├── services/       preset / snippet / wavetable-export
    ├── data/           preset / share-link / snippet-store / file-io / clipboard / png
    │                   player.svelte.ts / wavetable-processor.ts(AudioWorklet)
    ├── render/         draw / number-scrub / caret / autocomplete
    └── components/     SignalCard / ChainRow / Editor / AcPopup / SnippetModal / Legend
                        WaveView / SpectrumView / PhaseView / TableView
```

テスト(Vitest は `*.test.ts` を対象の隣に、Playwright は `frontend/e2e/`):

| Runner | File | 見るもの |
|---|---|---|
| Vitest | `logic/dsp/generate.parity.test.ts` | DSP 出力の正準 |
| Vitest | `logic/dsp/generate.test.ts` / `playback.test.ts` | 生成 / 試聴ブロック |
| Vitest | `logic/formula/parser.test.ts` / `logic/format.test.ts` | パース / 整形 |
| Vitest | `logic/serum-export.test.ts` | .wav / .png のバイト |
| Vitest | `data/preset.test.ts` / `data/snippet-store.test.ts` | シリアライズと検証 |
| Vitest | `components/SignalCard.reorder.test.ts` | Chain の並べ替え |
| Playwright | `e2e/audio-worklet` / `export` / `import-reload` / `snippet-roundtrip` | ブラウザでしか壊れない経路 |

### Target

| 版 | 変わる場所 | 出典 |
|---|---|---|
| v0.7.0 | ✅ `App.svelte` の Preview / Export を1行に統合しヘッダー直下へ、Refresh 撤去、E2E 1本 | `docs/milestones/v0.7.0.md` |
| v0.8.0 | ✅ `components/` を shadcn-svelte と kit で再構成、組み込みの4テーマとユーザー定義のテーマ(配色の経路は1つ)、フォント/アイコンのセルフホスト、UI 文言を `RULES.md` に揃える、ポインタ/キーボードの並べ替えとビジュアル回帰の E2E | `docs/milestones/v0.8.0.md` |
| v0.9.0 | ✅ y/z・`%`・空間の判定・q/p の範囲(1..1024)を Serum 2 に揃え、式ごと・Base・Out に出力の扱い(Raw/Clamp/Norm、Out は Clamp/Norm)、Phase の段は位相を置き換える | `docs/milestones/v0.9.0.md` |
| v0.10.0 | ✅ 式の `=`(代入)と最上位のカンマを受け付ける。Serum で1フレームしか埋まらない式に注記を出す | `docs/milestones/v0.10.0.md` |
| v0.11.0 | Frames × Samples の表示、Samples(256〜2048)を選んで 2048 点へ引き伸ばす | `docs/milestones/v0.11.0.md` |

## Confirmed Decisions

| ID | Decision | Context |
|---|---|---|
| D-1 | 試聴は AudioWorklet、契約は push 型 | [`playback-runs-in-audioworklet`](docs/codifier/index.html#playback-runs-in-audioworklet)(v0.2.0) |
| D-2 | 3層 + 依存ゼロの純粋コア。シリアライザも data/ に置く | [`serializers-live-in-data`](docs/codifier/index.html#serializers-live-in-data)(v0.2.0) |
| D-3 | Editor は Base/Stage の行の中で開き、常に1行だけ開く | [`editor-opens-in-selected-row`](docs/codifier/index.html#editor-opens-in-selected-row) |
| D-4 | 変数空間は式から導出し、Chain は段の型として記録する | [`formula-space-derived-not-declared`](docs/codifier/index.html#formula-space-derived-not-declared)(v0.4.0) |
| D-5 | Chain の並べ替えは dnd-kit。段の id は契約に出さない | [`chain-reorder-uses-dnd-kit`](docs/codifier/index.html#chain-reorder-uses-dnd-kit)(v0.4.1) |
| D-6 | テストランナーは Vitest と Playwright。ブラウザにバイト一致を求めない | [`test-runner-split`](docs/codifier/index.html#test-runner-split)(v0.5.1) |
| D-7 | スニペットは自由タグで分類し、変数空間を分類に使わない | [`snippets-classified-by-tags`](docs/codifier/index.html#snippets-classified-by-tags)(v0.6.0) |
| D-8 | UI は英語のみ。i18n はやらない(ISSUE-004 won't-do) | v0.5.0 |
| D-9 | 版は SemVer 2.0.0。v0.6.0 の次から適用、0.y.z の間は破壊的変更で MINOR | 2026-12-09 `docs/workflow.md` |
| D-10 | `floor` `ceil` `round` `pow` `!` は Serum に無いが、Formula Lab 独自機能として残す | 2026-12-09 Serum 2 解析後 |
| D-11 | Serum との差の是正は v0.9.0「Serum parity」に集める | 2026-12-09 |
| D-12 | 開発ルールは `RULES.md` に従う(UI ラベルは1語、ボタンは動詞・ラベルは名詞 等) | `RULES.md` |
| D-13 | Preview / Export は1行(Play・Note・Position │ Frames・Export)でヘッダー直下。Refresh は撤去 | v0.7.0(PR #14)、モック r4 |

## Milestone Track

| 版 | 主題 | Status |
|---|---|---|
| v0.2.0 | AudioWorklet 移行 / 3層の再定義(ISSUE-001/002) | ✅ |
| v0.3.0 | Fix Editor update | ✅ |
| v0.4.0 / v0.4.1 | 変数空間を見せる / Chain の並べ替え | ✅ |
| v0.5.0 / v0.5.1 | UI の英語化 / Playwright 基盤 | ✅ |
| v0.6.0 | スニペットの分類を enum からタグへ | ✅ |
| v0.7.0 | Preview & Export update | ✅ 実装済み(PR #14)。レイアウトは後続で詰める |
| v0.8.0 | Style update | ✅ 実装済み(PR #25〜#36) |
| v0.9.0 | Serum parity | ✅ 実装済み(PR #41)。既存のプリセットの出力が変わる(破壊的) |
| v0.10.0 | Assignment | ✅ 実装済み。今通る式の出力は変わらない(後方互換の機能追加) |
| v0.11.0 | Frames × Samples | 計画済 |
| — | 説明書 + Reference ドック / README 英語化 ほか | `docs/milestones/unassigned.md` |

## Undecided

| ID | Item | Note |
|---|---|---|
| ~~U-1~~ | ~~Preview / Export 欄の配置~~ | 解決 → D-13 |
| ~~U-2~~ | ~~Refresh の扱い~~ | 解決 → D-13(撤去) |
| ~~U-3~~ | ~~Export の区別のつけ方~~ | 解決 → アイコン+拡張子の札、`aria-label` は `Export .wav` / `Export .png` |
| ~~U-4~~ | ~~y と z の定義~~ | 解決 → v0.9.0 §1(入れ替え、分母を Serum に揃える) |
| ~~U-5~~ | ~~`%` の意味~~ | 解決 → v0.9.0 §2(Serum の整数の剰余) |
| ~~U-6~~ | ~~計算精度~~ | 解決 → v0.9.0 §3(今のまま) |
| ~~U-7~~ | ~~モードの判定~~ | 解決 → v0.9.0 §4(q 優先・大文字を区別、誤検出は注記) |
| ~~U-8~~ | ~~q の範囲~~ | 解決 → v0.9.0 §5(1..1024) |
| U-9 | CSP の `unsafe-eval` | ISSUE-003(deferred) |
| U-10 | CDN のセルフホスト | ✅ ISSUE-005 は v0.8.0 で done(PR #34) |
| U-11 | import 検証の Zod 化 | ISSUE-006(deferred) |
| U-12 | レスポンシブ / モバイル | ISSUE-007(deferred) |
| U-13 | 補完がスニペットを変数空間で絞らない | ISSUE-009(deferred) |
| U-14 | codifier の粒度しきい値 | `docs/codifier/config.json` が無く、仮の値(convention ≥2 / principle ≥5)で数えている |
| U-15 | `e2e/snippet-roundtrip.spec.ts` の不安定さ | 1本が時々落ちる(main で 6回中1回)。e2e は Ruleset の必須チェックなので PR が止まりうる |

## Skills

| Skill | Purpose | Ref |
|---|---|---|
| `codifier` | コードと履歴から規約の記事を起こし `docs/codifier/` に書く | `frontend/skills-lock.json`(gameundwatch/codifier) |
| `codifier-collect` | 履歴から決定、コードから定義を拾う | 同上 |
| `codifier-disjoint` | 重複する記事を見つけ、早い方へ統合を指示する | 同上 |
| `lexicon` | 用語の読み書き | `frontend/skills-lock.json`(gameundwatch/lexicon) |
