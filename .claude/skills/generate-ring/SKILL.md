---
name: generate-ring
description: 単語データを1リング分（最大100語）生成し、検証とレビューまで行う。引数はレベルIDと任意のリング番号（例: /generate-ring hs1、/generate-ring genre 野菜）。
argument-hint: <levelId> [ringNo またはジャンル名]
---

# generate-ring — 単語データを1リング分作る

引数: `$ARGUMENTS`（1つ目が levelId、2つ目は任意でリング番号またはジャンル名）

## 手順

1. `docs/DATA_SPEC.md` を読み、ルール（重複・形式・品質）を確認する。
2. 対象を決める:
   - `data/levels.json` で levelId が正しいか確認する。
   - リング番号の指定がなければ、`data/words/<levelId>/` の既存の最後のリングが100語未満ならその続き、100語ならその次の番号にする。
   - `genre` の場合はジャンル名で対象リングを決め、`title` にジャンル名を入れる。
   - **前のレベル（order が小さいレベル）がまだ空なら、ユーザーに警告する**（重複ルールが正しく働かないため）。
3. `word-data-generator` エージェントに、levelId・リング番号・（ジャンル名）・語数を渡して生成を依頼する。
4. `npm run data:check` を実行する。エラーがあれば修正して再実行する。
5. `word-data-reviewer` エージェントに、生成したファイルのパスを渡して点検を依頼する。指摘を反映し、もう一度 `npm run data:check` を通す。
6. ユーザーに報告する: レベル名、リング番号、語数（単語/熟語の内訳）、代表的な語を10個、レビューで直した点の要約。
7. ユーザーが良ければ `git commit`（例: `data: hs1 ring-003 を追加`）。
