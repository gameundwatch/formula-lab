# Formula Lab

**Serum 2 のための数式ウェーブテーブル・エディタ。** Serum 内蔵の Formula 入力を拡張し、
上限のない編集面・シンタックスハイライト/整形/補完/数値スクラブ・波形/スペクトル/位相/
3D俯瞰の可視化・Web Audio 試聴・Filter/Phaser の段積み・スニペット辞典・プリセット共有を
備え、Serum が読める形式(clm 付き `.wav` / Image用 `.png`)で書き出す。

## 特徴

- **数式で波形設計** — Serum 互換の式で Base 波形と Chain(Filter/Phaser)を記述
- **専用エディタ** — ハイライト / 整形(Shift+Alt+F)/ 補完 / Alt+ドラッグ数値スクラブ /
  括弧マッチ / 選択を括弧で囲む / 自動インデント
- **可視化** — 現フレーム波形・スペクトル(chroma)・位相・全フレーム3D俯瞰
- **試聴** — Web Audio(AudioWorklet)、Note / Frames / WT Position
- **エクスポート** — Serum 用 `.wav`(clm チャンク)/ `.png`(Image Import)
- **共有** — プリセットの JSON 保存・読込・URL 共有 / スニペット辞典の入出力

## セットアップ

要件: Node 22 系 / pnpm 10 系。

```bash
cd frontend
pnpm install
pnpm dev        # http://localhost:5173
```

その他のスクリプト: `pnpm build`(本番ビルド)/ `pnpm check`(型)/ `pnpm test`(Vitest)/
`pnpm lint`・`pnpm format`(Biome)。

## ディレクトリ構成

```
formula-lab/
├── frontend/            アプリ本体(Vite + Svelte 5 + TypeScript)
│   └── src/
│       ├── lib/
│       │   ├── logic/   純ロジック(数式パーサ/DSP/FFT/生成/整形/エクスポート)
│       │   ├── data/    データアクセス(プリセット/共有/ファイル/スニペット/Web Audio)
│       │   ├── components/  Svelte UI
│       │   ├── render/  UI補助(canvas描画/スクラブ/補完)
│       │   ├── state.svelte.ts  状態(Svelte 5 runes)
│       │   └── types/   ドメイン型
│       └── App.svelte
├── docs/                設計記録 + 課題台帳(ja-JP/ = 日本語, ルート = en-US)
│   ├── adr/             意思決定記録(英語のみ)
│   ├── codifier/        コードと履歴から起こした規約の記事
│   ├── issues.md        既知の課題・後回し事項の台帳(英語)/ ja-JP/ に日本語版
│   ├── milestones/      版ごとの計画(vX.Y.Z.md)と版未定の将来機能(unassigned.md)
│   ├── semver.md        SemVer 2.0.0 仕様(原文)/ ja-JP/ に和訳
│   └── ubiquitous.md    用語台帳(英語正準)
└── CLAUDE.md            開発の統治ドキュメント(まず読む)
```

## 既知の制約

- ~~**Safari では試聴音が出ない**(WebKit の ScriptProcessorNode 由来)。Chrome / Chromium
  系で動作。将来 AudioWorklet 化で解決予定(`docs/ja-JP/issues.md` ISSUE-002)。~~
    -> v0.1.0にて修正
- UI は英語(v0.5.0 で日本語を全廃)。デスクトップ前提レイアウト。

## 開発

開発の方針・規律・不可侵の設計原則は **`CLAUDE.md`** を参照。設計判断の記録は
`docs/`、課題は `docs/ja-JP/issues.md`(英語版 `docs/issues.md`)。

版は [Semantic Versioning 2.0.0](https://semver.org/) に従う。適用の規則は
`docs/ja-JP/workflow.md`「バージョニング」。

## ライセンス

未定(必要に応じて設定)。
