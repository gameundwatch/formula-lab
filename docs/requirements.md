# 要件

移行の起点となった意図・スコープ・データ契約の記録。機能は元 HTML プロトタイプから
一切変えていない。

## 5W1H

- **Why(存在理由)**: **Serum 2 の Formula 文字入力を拡張し、可用性を上げた外部
  エディタ**。Serum 内蔵 Formula 欄の貧弱な入力体験(文字数上限・ハイライト/補完/
  可視化/試聴/段積みなし)を、上限のない編集面・ハイライト/整形/補完/数値スクラブ・
  波形/スペクトル/位相/3D俯瞰の可視化・Web Audio 試聴・Chain 段積み・スニペット辞典・
  プリセット共有で拡張し、Serum が読める形式(clm 付き `.wav` / Image 用 `.png`)で
  書き出す。
- **Who(利用者)**: 公開Webアプリ。Serum 2 ユーザーで、倍音・加算合成・FFT・位相など
  数式表現に抵抗のない層。ロールは単一。UI は日本語。
- **What(中心機能 / MVP核)**: ① Base 数式の編集 ② Chain(Filter/Phaser 段) ③ 波形
  テーブル生成(FFT/加算/時間領域) ④ 4種の可視化 ⑤ Web Audio 試聴 ⑥ Serum 向け
  エクスポート。補助: スニペット辞典、プリセットの保存/読込/URL共有。
- **When/Where**: デスクトップブラウザ。Canvas 多用。音作りセッション中に随時起動する道具。
- **How(主要動線)**: 数式を書く/スニペット挿入 → 再評価 → 可視化・試聴で確認 →
  Chain で加工を重ねる → Serum へエクスポート、またはプリセット共有。

## スコープ

- **backend: none** — サーバ通信ゼロ、完全にクライアント完結。永続化は localStorage、
  共有は URL ハッシュ + クリップボード。
- **保守ホライズン: 長期・成長前提**。層の数は3層のまま、作り込みの深さと
  ワークフローの厳格さを上げる。TypeScript・型契約・i18n readiness・a11y・
  レイヤ分離・テスタビリティ・性能の継ぎ目を重視。

## データ契約

API エンドポイントは無し(backend none)。ローカル永続化・共有・エクスポートの形を
**リソースの正直な表現**として整理。シリアライズを知るのは data-access 層のみ。

### Preset(プリセットの正準表現)
- 形: `{ formatVersion: number, name: string, base: string, chain: Stage[] }`
- シリアライズ(同一 `Preset` 型を入出力する純関数):
  - ファイル JSON(`.json` DL/アップロード)
  - 共有 URL: `#p=<base64url(JSON)>`
  - localStorage 作業状態(`formulaLab.formulas.v2`)= `{ base, chain }`
- FE 都合で散らばっていた3表現を単一の `Preset` 型に集約。

### Stage(チェーンの1段)
- 形: `{ type: 'filter' | 'phaser', src: string, isMuted: boolean }`
- 内部・シリアライズとも正準形で一致。旧形式(`'phase'`/`mute`)は非対応。

### Snippet / SnippetDictionary
- Snippet: `{ label, category, insert, sel?, caret? }`(label は補完で打てる識別子)
- 辞典の入出力封筒: `{ format: 'formula-lab.snippets', version: 1, snippets: Snippet[] }`
- localStorage: `formulaLab.userSnippets.v1`

### Wavetable(生成結果 — 内部データ、永続化しない)
- 論理形: `{ frames, spectra, phases, isSpectral }`。描画・試聴・エクスポートが参照する
  中心データ。永続化対象ではない。

### エクスポート形式(Serum 相互運用)
- `.wav`: Serum の `clm` チャンク(フレーム長 2048)付き PCM。
- `.png`: 2048×256、輝度=振幅、上端=フレーム0(Serum Image Import 仕様)。

## スコープ外(将来課題)
クラウド保存 / アカウント / 共有サーバ、翻訳カタログ・言語切替 UI、AudioWorklet 化、
CDN セルフホスト、レスポンシブ拡張は現状スコープ外。詳細は `docs/gapple/features.yaml`。
