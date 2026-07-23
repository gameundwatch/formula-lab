# Phase 7 — Feature audit (origin vs current implementation)

元本 `origin/formula_lab.html` を精読し、存在した機能を体系的に棚卸しして、
現 Svelte 実装(`frontend/`)と差分照合したもの。
状態: ✓ 実装済 / △ 部分的・要修正 / ✗ 欠落。

---

## A. Formula language / parser
| 機能 | 状態 |
|---|---|
| 関数(sin…pow, min/max/sum/avg, rand/rrnd) | ✓ |
| 演算子・三項・比較・暗黙の乗算 | ✓ |
| 変数 x/w/y/z/q/p/in・定数 pi/e | ✓ |
| 日本語エラーメッセージ | ✓ |

## B. Wavetable generation
| 機能 | 状態 |
|---|---|
| Spectral(q)/時間領域モード | ✓ |
| Chain: Filter(時間/FFTビン)・Phaser | ✓ |
| 決定論シード乱数・大域正規化・spectra/phases | ✓ |
（DSP は origin 出力パリティテストでロック済）

## C. Main Editor(struct-editor)
| 機能 | 状態 |
|---|---|
| 複数行編集・行番号ガター・アクティブ行バー・自動伸長 | ✓(復元済) |
| シンタックスハイライト | ✓ |
| 括弧マッチハイライト(.mp) | ✓(復元済) |
| インデントガイド(.ig) | ✓(復元済) |
| Tab インデント / Shift+Alt+F 整形 | ✓ |
| Enter 自動インデント・括弧展開 | ✓(復元済) |
| Backspace で空 `()` ペア削除 | ✓(復元済) |
| `(` で選択範囲を囲む | ✓(復元済) |
| 数値スクラブ(Alt+ドラッグ) | ✓ |
| **補完が対象(target)の変数集合で絞られる** | **△ 未対応(GAP-2)** |
| 補完ポップアップの並び(kind→name→desc)+ヒント脚注 | △ 軽微差(GAP-6) |

## D. Summary rows(Base + Chain 各ステージ)★最大の欠落
元本の `makeSummaryInput`: サマリ行は **read-only ではなくインライン編集可能**。
| 機能 | 状態 |
|---|---|
| 行内の一行エディタ(summary-ta + ハイライト overlay) | **✗ 欠落(GAP-1)** |
| 行内編集の autocomplete | **✗ 欠落(GAP-1)** |
| 行内編集の 数値スクラブ | **✗ 欠落(GAP-1)** |
| 空のときの placeholder(Base「式が空です」/ Stage「例: …」) | **✗ 欠落(GAP-1)** |
| Enter で確定・保存 | **✗ 欠落(GAP-1)** |
| 行の input へ focus するとその行が選択される | **✗ 欠落(GAP-1)** |
| 行(textarea 以外)クリックで Editor に開く | ✓ |
現状: サマリ行は `highlightCode` の表示専用にしてしまった。

## E. Chain UI
| 機能 | 状態 |
|---|---|
| Filter/Phase 追加・Mute(その場トグル)・削除 | ✓ |
| ドラッグ&ドロップ並べ替え | ✓ |
| **ドラッグはグリップ(handle)からのみ開始**(入力のテキスト選択を邪魔しない) | **△ 現状は行全体 draggable(GAP-4)** |
| **ステージ間コネクタ(.chain-conn 下矢印 + Base/Out ラベル)** | **✗ 欠落(GAP-3)** |
| **空チェーン時のメッセージ**「ステージなし — Base波形がそのまま出力されます。」 | **✗ 欠落(GAP-3)** |

## F. Visualizers
| 機能 | 状態 |
|---|---|
| 波形+Crest / スペクトル+zoom / 3D俯瞰+orbit+選択フレーム強調 / 位相+range | ✓ |
| Legend 和音構成音トグル | ✓ |

## G. Preview / audio
| 機能 | 状態 |
|---|---|
| Play/Stop(Safari resume 対応済)/ Note / Frames / Scan LFO+追従 / WT Position | ✓ |

## H. Export
| .wav(clm)/ .png(Serum Image) | ✓ |

## I. Preset
| 機能 | 状態 |
|---|---|
| 保存/読込/共有/名前/reseed/Refresh/URLハッシュ | ✓ |
| 読込時に名前をプリセット名→無ければファイル名から補完 | △ 現状 p.name のみ(GAP-5 軽微) |

## J. Snippets
| モーダル・追加/編集/削除・import/export・カテゴリ分類 | ✓ |

## K. Persistence
| localStorage(作業状態 + スニペット) | ✓ |

## L. Misc
| Char count / modebadge / footer | ✓ |

---

## 欠落一覧(優先度順)— すべて修正済み ✓
- **GAP-1(大) ✓: サマリ行のインライン編集**(Base + 各ステージ)。`SummaryInput.svelte`
  = 行内一行エディタ + autocomplete + 数値スクラブ + placeholder + Enter確定 +
  focusで行選択。モデルを canonical(一行)に統一し、Editor は整形ビューとして
  再シード(origin buildUI 準拠)。
- **GAP-3(中) ✓: チェーンのコネクタ表示 + 空チェーンメッセージ**(`.chain-conn`
  Base/Out ラベル + `.chain-empty`)。
- **GAP-2(中/correctness) ✓: 補完の変数を対象の許可変数で絞る**。`Autocomplete`
  コントローラ + `app.activeVars`/`varsForStage`。Phaser 編集中は q 非表示。
- **GAP-4(小) ✓: ドラッグはグリップからのみ**(grip mousedown で row.draggable を
  同期 DOM 設定)。moveStage は選択ステージを保持。
- **GAP-5(小) ✓: プリセット読込時の名前フォールバック**(ファイル名から)。
- **GAP-6(小) ✓: 補完ポップアップの並び順(kind→name→desc)+ ヒント脚注**
  (`AcPopup.svelte`)。

新規部品: `render/autocomplete.svelte.ts`(共有コントローラ)、`AcPopup.svelte`、
`SummaryInput.svelte`。Editor はモデル(canonical)/ 整形ビュー分離に再設計。
すべて元本に存在した機能の再現(機能追加ではない)。
