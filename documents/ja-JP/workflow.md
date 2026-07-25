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
  `pnpm check`+`biome`+`test` を green に。
- **Release**: 「dev サーバが動く + 静的ビルド成功」まで。デプロイは引き渡し後。

## CI
push で `pnpm install → typecheck → biome ci → test`。ワークフローファイルは導入時に
追加(テンプレートとして残す)。
