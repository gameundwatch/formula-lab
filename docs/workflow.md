# 開発ワークフロー

ソロ・長期成長前提。持続可能だが過重でない規律。

## 開発哲学
- **DSP 忠実性が最優先**。生成波形/スペクトル/位相/エクスポートが Serum 互換で正しい
  こと。出力を変える変更はパリティテストを通す。
- **レイヤ分離**: logic = framework 非依存 TS + テスト、UI = Svelte シェル、
  data-access = シリアライズ独占。state → services → data + 純粋コア([`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services))。
- **見た目・挙動の忠実性**、トークン優先、契約は一点、二重管理なし。
- 犠牲にするもの: 早すぎる機能・投機的抽象・重い依存(YAGNI)。

## フロー(5W1H)
- **Who**: ソロ。**What**: 変更単位=1コンポーネント/1ロジックモジュール(小さく)。
- **When**: 実装 → 検証(型 + Biome + Vitest、UI は振る舞い) → コミット → push(CI) → main。
- **Where**: `main` は常時リリース可能で、直接コミットしない。変更はすべて種別付きの
  ブランチ(`feature/` `docs/` `hotfix/` `chore/`)で行う。規則は `RULES.md`「Git」。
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
- **見た目 = ビジュアル回帰**(`e2e/visual.spec.ts`、v0.8.0〜): 4つの組み込みテーマの初期画面・
  Chain・Snippets を `toHaveScreenshot()` で基準画像と比べる。文字の描かれ方は OS ごとに違うので、
  基準画像(`e2e/visual.spec.ts-snapshots/*-chromium-linux.png`)は CI と同じ Linux で撮り、ほかの OS
  では飛ばす。Mac では Docker で `pnpm test:visual`(比べる)/ `pnpm test:visual:update`(撮り直す)。
  見た目を意図して変えたら撮り直して、差分の画像を確かめてからコミットする。
- ブラウザ側に Node とのバイト一致は要求しない。健全性(例外なし / NaN なし / 全ゼロで
  ない)だけを見る。**ブラウザ側の不一致で `generate.ts` を触ってはいけない**。[`browser-dsp-checked-for-sanity`](codifier/index.html#browser-dsp-checked-for-sanity)。
- ロケータは `data-testid`(play / export-wav / export-png / import-preset)。
  文言変更や UI 再設計で無効化されないため。

## desiderata

- 機能・不具合・技術的負債は [`desiderata.yaml`](./desiderata.yaml) だけに書く。版ごとの計画の文書は作らない。
  欄の意味はファイルの先頭にある。
- **書く視点**: 反映済みの項目も、まだ反映していない時点の視点で書く。`problem` に困りごと、`goal` に
  完了条件、`notes` に原因・制約・採らない案を書く。
- **足す**: `version: null` と `priority` を付けて足す。見送った項目は消さず、理由を `notes` に書いて残す。
  予定の版は書かない。
- **反映した**: その版をリリースする前に、`version` を埋めて `priority` を消す。文章は書き直さない。
- **参照する**: 他の文書やコードからは、版や節番号ではなく `id` で指す。
- 課題に属さない決定は `DESIGN.md` と `docs/codifier/` に書く。

## バージョニング

- **準拠**: Semantic Versioning 2.0.0。参照: [`semver.md`](./semver.md)
  (原文 https://semver.org/spec/v2.0.0.html、出典 https://semver.org/)
- **表記**: タグは `v` + semver(`v0.7.0`)。ブランチに版の名前は付けない。
- **版の出どころ**: `frontend/package.json` の `version`(`v` を除いた同じ値)だけ。
  これを上げたコミットが `main` に入ると、`release.yml` が検証してタグと Release を作る。
  タグも Release も手では作らない。
- **公開 API**(仕様 1 の宣言): 利用者が保持・交換するもの。
  1. 保存データ — プリセット JSON / 共有リンク / localStorage / スニペットの export。
     形の正準は `frontend/src/lib/types/`。
  2. 式の言語 — 受け付ける構文・変数・関数。
  3. 書き出し — Serum 向け `.wav`(clm チャンク)/ `.png` の形式。

| 変更 | 1.0.0 以降 | 0.y.z の間 |
| --- | --- | --- |
| 公開 API の後方互換を壊す | MAJOR | MINOR |
| 後方互換の機能追加 / 廃止予定化 | MINOR | MINOR |
| 後方互換のバグ修正 | PATCH | PATCH |
| 公開 API に触れない変更(テスト・CI・ドキュメント) | 版を切らない | 版を切らない |

- **0.y.z の間**は仕様 4 に従う。後方互換を壊す変更は MINOR で上げ、`docs/desiderata.yaml` の
  該当する項目に `breaking: true` を付け、リリースノートに「破壊的」と明記する。1.0.0 へ上げる条件は別途決める。
- **適用範囲**: v0.6.0 の次の版から。v0.1.0〜v0.6.0 のタグと Release は書き換えない
  (仕様 3)。過去の番号は当時の付け方のまま残す。
- **形式番号は別物**: `Preset.formatVersion`、スニペット export の `version`、
  localStorage キーの `.v1` / `.v2` はアプリの版と独立して動く。

## CI
push で `pnpm install → typecheck → biome ci → test`。加えて e2e ジョブ
(`playwright install --with-deps chromium` をキャッシュして `pnpm test:e2e`)。

`frontend/package.json` を含む `main` への push で `release.yml` が動く。未リリースの版なら
`check → lint → test → build` で検証し、`vX.Y.Z` のタグと Release を作る(既にあれば何もしない)。
成功すると `pages.yml` が最新の Release を GitHub Pages に出す。
