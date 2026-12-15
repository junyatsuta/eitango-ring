---
name: build-next
description: docs/ROADMAP.md の次の未完了タスクを進める。ユーザーが「作り始めて」「続きをやって」「次へ進めて」と言ったときに使う。
---

# build-next — ROADMAP の次のタスクを進める

1. `CLAUDE.md` と `docs/ROADMAP.md` を読む。まだこのセッションで読んでいなければ `docs/SPEC.md`・`docs/ARCHITECTURE.md`・`docs/DATA_SPEC.md` も読む。
2. ROADMAP の **最初の未完了 `[ ]` タスク** を特定し、何をやるかを1〜2行でユーザーに伝える。
3. そのタスクを実装する。
   - AWS リソースの作成・変更、`git push`、大きな依存追加、IDEAS.md の機能は、実行前にユーザーの許可を取る（CLAUDE.md「必ずユーザーの確認を取ること」）。
   - 仕様が曖昧なら質問する。
4. `npm run lint` と `npm run test`（Phase 0 完了後）を実行して通ることを確認する。
5. ROADMAP の該当タスクを `[x]` にする。
6. 同じフェーズに残りのタスクがあれば続けて進める。フェーズの最後のタスクが終わったら止めて、次の内容をユーザーに報告する:
   - できたこと（箇条書き3〜5行）
   - ユーザーが自分で動作確認する方法（例: `npm run dev` で http://localhost:5173 を開く）
   - 次のフェーズの概要と、進めてよいかの確認
7. 区切りのよいところで `git commit` する（日本語のメッセージ）。push はしない。
