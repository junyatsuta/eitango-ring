---
name: data-status
description: 単語データの進捗（レベル別の語数・熟語数・目標に対する達成率・次のリング番号）を表で表示する。
---

# data-status

1. `npm run data:status` を実行する（レベル別の表が出る。JSONは読まない）。
2. 表をそのまま Markdown で示し、「次に生成すべきもの」（`data:status` の表は order 順。上から最初の未達成レベル。group 順ではない）を1行で提案する。
3. ジャンル別の未作成ジャンルが必要なときだけ、`data/levels.json` の genres と `data/words/genre` の title を突き合わせる。
