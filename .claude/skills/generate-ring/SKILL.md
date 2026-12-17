---
name: generate-ring
description: 単語データを1リング分（最大100語）作る。候補語→一括重複チェック→TSV生成→JSON変換・機械検証→AI品質レビュー→最終検証。引数はレベルIDと任意のリング番号（例: /generate-ring hs1、/generate-ring genre 野菜）。
argument-hint: <levelId> [ringNo またはジャンル名]
---

# generate-ring — 1リング分の生成（トークン節約フロー）

引数: `$ARGUMENTS`。JSON全文・既存リングは読まない。中間ファイルは `.work/`（gitignore済み）に置く。

1. **対象決定**: `npm run data:status` で levelId・次のリング番号を確認（genre はジャンル名を `--title` に）。order が小さいレベル（`data:status` の表の上、`levels.json` の order 基準。画面の group 順ではない）が空なら警告。レベルの選定方針は `data/levels.json` の description、必要なら `docs/DATA_SPEC.md` §1。
2. **候補語**: 目標語数の1.3倍程度を、そのレベルで頻出・重要な順に書く（熟語・句動詞は2〜3割。`drama`/`casual` はもっと多くてよい）。`.work/cand-<levelId>-<NNN>.txt`（1行1語）。
3. **一括重複チェック**: `npm run data:dup -- <levelId> .work/cand-….txt`。`DUP`/`DUP~`（同レベル以前に有り）は除外。前のレベルに無い語義だけ要るなら残して語義を絞る。`LATER`（後のレベルに有り）は後ろ側が削除対象なので報告に回す。足りなければ補充して再実行（変更分のみ）。
4. **TSV生成**: 採用語を最大100語に絞って `word-data-generator` に渡す（候補ファイルのパス・levelId・ring・方針1行だけ。1リング=1エージェント、同時3つまで。1〜2リングなら自分で書いてもよい）。エージェントが `data:import` まで行う。
5. **機械検証**: `data:import` がエラー0で通っていること（エラーは該当行だけ直す）。
6. **AI品質レビュー**: `word-data-reviewer` にレビュー用TSV（`data:extract`）で全語を確認させる。返答は問題のある語と修正だけ。`data:patch` で反映済み。
7. **最終検証**: `npm run data:check` を1回（変更なしで繰り返さない）。`npx prettier --check data/words/<levelId>`。
8. **報告（簡潔に）**: レベル・リング・語数（単語/熟語）、直した件数、要判断があればその語だけ。コミットは `data: <レベル名>（<levelId>）ring-NNN を追加`。
