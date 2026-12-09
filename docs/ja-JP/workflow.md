# 開発ワークフロー

ソロ・長期成長前提。持続可能だが過重でない規律。

## 開発哲学
- **DSP 忠実性が最優先**。生成波形/スペクトル/位相/エクスポートが Serum 互換で正しい
  こと。出力を変える変更はパリティテストを通す。
- **レイヤ分離**: logic = framework 非依存 TS + テスト、UI = Svelte シェル、
  data-access = シリアライズ独占。state → services → data + 純粋コア(ADR-0002)。
- **見た目・挙動の忠実性**、トークン優先、契約は一点、二重管理なし。
- 犠牲にするもの: 早すぎる機能・投機的抽象・重い依存(YAGNI)。

## フロー(5W1H)
- **Who**: ソロ。**What**: 変更単位=1コンポーネント/1ロジックモジュール(小さく)。
- **When**: 実装 → 検証(型 + Biome + Vitest、UI は振る舞い) → コミット → push(CI) → main。
- **Where**: `main` は常時リリース可能。非自明な変更は短命トピックブランチ。
  PR 必須にはしない(セルフレビュー)。
- **Why**: ソロ + 長期 → 軽量ブランチ + 自動検証(CI)が第二のレビュアー代わり。

```mermaid
flowchart LR
  Design["設計: Phase3図 + Preset契約 + 用語台帳と照合"]
  Impl["実装: 層を維持(services=data への唯一の入口 / logic=純TS / UI=Svelte)"]
  Test["検証: pnpm check + biome + vitest / UI=振る舞い"]
  Commit["コミット(小さく)"]
  Push["push → CI(typecheck/lint/test)"]
  Merge["main へマージ(常時リリース可能)"]
  Design --> Impl --> Test --> Commit --> Push --> Merge --> Design
  Test -- fail --> Impl
```

## PDCA サイクル
- **Design**: Phase3 図(層+依存方向)、`Preset`/`Stage`/`Snippet` の正準形、用語台帳と
  照合。新概念は使う前に台帳へ登録。
- **Implement**: 層と依存方向を保持。上層から `data/` を直接 import しない(例外2つ)。
  logic に Svelte を import しない。命名文法に従う。
- **Test**: logic 層は Vitest。可能なら origin 出力とのパリティで DSP 忠実性を担保。
  UI は振る舞いチェックリスト(`behavior-checklist.md`)。毎変更で
  `pnpm check`+`biome`+`test` を green に。Playwright に回すものは後述「ランナー2つ」。
- **Release**: 「dev サーバが動く + 静的ビルド成功」まで。デプロイは引き渡し後。

## ランナー2つの線引き(v0.5.1)

- **logic 層の純関数と state の単体 = Vitest**(`src/**/*.test.ts`、jsdom)。DSP 忠実性は
  ここで固定する。出力の正準は `generate.parity.test.ts`。
- **ブラウザでしか壊れない経路 = Playwright**(`e2e/*.spec.ts`): AudioWorklet、blob
  ダウンロード、file input、リロード、実レイアウト上のポインタ操作。Vitest で書けるものは
  Vitest に置く。
- `pnpm test:e2e` は **ビルド版**(`pnpm build && pnpm preview`、base `/formula-lab/`)に
  対して Chromium で回す。dev サーバ(base `/`)だと Pages でしか出ない worklet URL の
  不具合を見逃す。
- WebKit / Firefox は project 定義だけ置き、リリース前にローカルで任意実行
  (`pnpm exec playwright test --project=webkit`)。CI は Chromium のみ。
- ブラウザ側に Node とのバイト一致は要求しない。健全性(例外なし / NaN なし / 全ゼロで
  ない)だけを見る。**ブラウザ側の不一致で `generate.ts` を触ってはいけない**。ADR-0006。
- ロケータは `data-testid`(play / export-wav / export-png / import-preset / refresh)。
  文言変更や UI 再設計で無効化されないため。

## CI
push で `pnpm install → typecheck → biome ci → test`。加えて e2e ジョブ
(`playwright install --with-deps chromium` をキャッシュして `pnpm test:e2e`)。
