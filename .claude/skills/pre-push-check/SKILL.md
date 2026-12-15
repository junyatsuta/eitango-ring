---
name: pre-push-check
description: GitHub の public リポジトリへ push する前の安全チェック。秘密情報、環境固有ファイル、権利的に問題のあるデータ、README/LICENSE の整備状況を確認する。
---

# pre-push-check — public 公開前チェック

1. `git status` と `git diff --cached --stat`、未 push のコミット一覧（`git log @{u}..` が使えなければ全履歴）を確認する。
2. `publish-safety-reviewer` エージェントに点検を依頼する。
3. 追加で次を実行する:
   - `npm run lint`、`npm run test`、`npm run build`、`npm run data:check`
4. 結果を「問題なし / 要修正 / 要確認」に分けて報告する。
   - 要修正があれば、修正案を示し、ユーザーの了承を得てから直す。
   - **すでにコミット済みの秘密情報が見つかった場合**: push を中止し、ユーザーにキーの無効化（ローテーション）を最優先で案内する。履歴の書き換えはユーザーの確認を取ってから。
5. すべて問題なければ「push してよい状態です」と伝える。push 自体はユーザーの指示があるまで行わない。
