# 技術スタック

証拠に基づき保守的に選定。**「入れなかったもの」の記録が、将来の無駄な依存追加を
防ぐ**ため重要。

## 採用

| カテゴリ | 選定 | 役割 / 根拠 |
|---|---|---|
| 言語 | **TypeScript**(strict) | 全層の型・契約。JS→TS が最大の retrofit コスト |
| ビルド | **Vite**(素 Svelte+Vite, `svelte-ts`。SvelteKit ではない) | dev/バンドル/静的ビルド。SSR/ルーター不要 |
| UI | **Svelte 5**(runes) | UI シェル層のみ。反復UIと派生状態に適合 |
| コンポーネント/テーマ | **shadcn-svelte**(bits-ui) | 標準クロム + カラーテーマトークン層(後述、init は未実施) |
| スタイル | **Tailwind v4** + CSS変数テーマ | ユーティリティ + トークン |
| 状態 | **Svelte built-ins**(`$state`/`$derived`) | 専用ライブラリなし |
| テスト | **Vitest** | logic 層の単体テスト。DSP は origin 出力パリティで固定 |
| E2E | **Playwright**(CI は Chromium) | ブラウザでしか壊れない経路のみ: worklet・ダウンロード・import・リロード([`test-runner-split`](../codifier/index.html#test-runner-split)) |
| Lint/Format | **Biome** | 初日から規律(.ts 担当。.svelte は svelte-check) |
| パッケージ管理 | **pnpm** | — |
| レンダリング | **CSR/SPA・静的ホスティング** | 純クライアントツール |

## 棄却(=将来、足さないこと)

- **Router** — 単一ページ。ルート無し。URLハッシュは共有プリセット運搬のみ。
- **専用状態管理(Zustand/Jotai等)** — 共有状態は小規模。Svelte runes で十分。
- **重量 UI ライブラリ(MUI等)** — Canvas/Audio/Editor に無力。
- **ネットワークライブラリ(axios/TanStack Query)** — backend なし・fetch ゼロ。
- **SSR/メタフレームワーク(Next/Nuxt/SvelteKit-SSR)** — 純クライアント。
- **DSP ライブラリ / wasm** — 自作実装をパリティテストで固定。置換は禁物。
- **Zod** — import の信頼境界は小さく手書きバリデータで足りる(増えたら再検討)。

## shadcn-svelte について

スタックには含むが **init は未実施**(移行の再現は bespoke CSS で行った)。カラー
テーマ・ボタン等コンポーネントの**見た目変更タスク時**に導入する。Phase 7 の再現は
「現状の見た目を再現」する義務があったため、既存 CSS を維持した。

## Scaffold コマンド(セットアップ参考)

```
pnpm create vite@latest frontend --template svelte-ts
cd frontend && pnpm install
pnpm add -D tailwindcss @tailwindcss/vite
# vite.config.ts に tailwindcss() プラグイン + $lib エイリアス、app.css に @import "tailwindcss"
pnpm dlx shadcn-svelte@latest init      # 見た目変更タスク時に
pnpm add -D @biomejs/biome && pnpm exec biome init
pnpm add -D vitest @testing-library/svelte jsdom
pnpm add -D @playwright/test && pnpm exec playwright install chromium
```
