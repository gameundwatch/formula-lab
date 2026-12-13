# 振る舞いチェックリスト

「操作 → 期待結果」の一覧。UI 変更の回帰確認の基準(単一ページアプリ)。

## 初期化 / ロード
1. ページを開く → Base 初期値が読み込まれ、4 canvas に波形/スペクトル/位相が描画。
2. `#p=` 付き URL → ハッシュ内の Base/Chain/preset名を復元(localStorage より優先)。
3. ハッシュ無しで開き直す → 前回 localStorage の Base/Chain を復元。
4. 起動時 Base 行が開いている(常にどれか1行が開いている)。

## Base 数式編集
5. Base 行の文字をクリック → その行がその場で伸びてエディタになり、キャレットは
   クリックした文字の位置に立つ。他の行は畳まれる。
6. 数式編集 → ハイライト更新・波形再評価。畳まれた行も1行のまま直接編集できる。
7. 不正な式 → `#err` に日本語エラー。
8. `q` を含む式 → FFT/加算(スペクトル)モード / 含まねば時間領域(modebadge に表示)。
9. Shift+Alt+F → 数式が整形される。
10. Tab → インデント挿入 / Shift+Tab → アウトデント(選択範囲があれば選択行すべて、
    選択は保持)。
10b. Esc → 補完が開いていれば閉じ、なければ入力欄から抜ける(行は開いたまま)。
11. Alt+ドラッグ(数値上) → 数値スクラブで波形更新。
12. 入力中 → 補完候補が出て挿入できる(対象の許可変数で絞られる)。

## Chain(Filter / Phaser ステージ)
13. + Filter → filter ステージ追加、その行が開く。
14. + Phase → phaser ステージ追加。
15. ステージ行の文字をクリック → その行が開き、Base 行は畳まれる。展開しても
    Mute / ✕ / 文字数の位置は動かない。
16. mute → 処理除外で波形変化。
17. delete → 削除(開いていた場合は Base に戻る)。
18. グリップをドラッグ → 掴んだ行の Editor が閉じ、周りの行がリアルタイムに退く。
    離すと順序確定・再評価。
18b. グリップに Tab で到達 → Space で掴み、↑↓ で移動、Space で確定 / Esc で取り消し。
    読み上げは `Picked up Spectrum stage, position 2 of 4.`(英語、[`reorder-announcement-names-stage`](../codifier/index.html#reorder-announcement-names-stage))。

## プレビュー / 試聴
19. Position → 現フレーム波形更新、スライダー右の数字が変わる。
20. Frames 変更 → フレーム数・table3d 再生成。
21. Note 変更 → 試聴ピッチ変化。
22. **Safari** で ▶ Play → 音が出る(ISSUE-002)。CI では検証不能 —
    `pnpm build && pnpm preview --host` で実機から確認する。
23. Play(丸いアイコン)→ Web Audio で試聴、アイコンが Stop に。
24. Stop → 停止、Play に戻る。
25. Spectrum の zoom 変更 → 表示範囲が変わる。
26. table3d をドラッグ → 3D ビュー回転。

## エクスポート / プリセット
27. Export .wav → clm チャンク付き wav ダウンロード。
28. Export .png → 2048×256 の png ダウンロード。
29. 保存 → Base/Chain の JSON ダウンロード。
30. 読込 → JSON で Base/Chain 復元(名前はプリセット名→ファイル名でフォールバック)。
31. 共有 → URL クリップボードコピー + ハッシュ更新。
32. preset name → 保存/共有に反映。
33. reseed → 乱数波形変化。
34. ~~Refresh ↵ → 再評価。~~ v0.7.0 で撤去(保存は編集ごとに自動で走る)。番号は詰めない。

## スニペット辞典(モーダル)
35. Snippets → モーダルで辞典一覧表示。
36. 追加 → 新規スニペット保存・補完反映。
37. 編集/削除 → localStorage 保存・補完反映。
38. Export → スニペット JSON ダウンロード。
39. Import → JSON マージ(追加/更新/スキップ件数表示)。
40. Close / Esc / オーバーレイクリック → モーダルが閉じる。
41. **再生中に**数値を Alt+ドラッグで連続変更 → 音が途切れない(ISSUE-001)。
