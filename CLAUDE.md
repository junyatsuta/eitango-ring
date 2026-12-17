# CLAUDE.md — 英単語リング（eitango-ring）

紙の単語カード（リング）をWebで再現する個人用の英単語学習サイト。単語を最大100語の「リング」に分け、覚えた語を外し、7/30/90日後に抜き打ちチェックする。学習状態はクラウド（Amplify）に保存して端末間で同期する。リポジトリは **GitHub で public**（他の人が clone して自分のAWSに立てられる）。

## ドキュメントは必要なものだけ読む（全部を最初に読まない）

| 作業 | 読むもの |
|---|---|
| 単語データ生成・校閲 | `/generate-ring` スキル（必要なら `docs/DATA_SPEC.md` の該当節だけ） |
| UIの変更 | `docs/SPEC.md` の関連箇所 |
| 構成・保存方式・AWS | `docs/ARCHITECTURE.md` |
| 進捗・次のタスク | `docs/ROADMAP.md`（`/build-next`） |
| 新機能の検討 | `docs/IDEAS.md`（**承認なしに実装しない**） |

同一セッションで変更のないドキュメントは読み直さない。

## 進め方

- 「続きをやって」等は `docs/ROADMAP.md` の最初の未完了タスクから（`/build-next`）。終えたらチェックボックスを更新し、フェーズ完了時に日本語で短く報告して次へ進んでよいか確認する。
- 曖昧・矛盾する仕様は大きく作り込まず質問する。小さな判断は妥当な方を選び、報告で触れる。
- 返答・コミットメッセージ・ドキュメントは **日本語**。識別子は英語、コメントは日本語可。
- TypeScript strict、`any` 禁止。学習状態の保存は `ProgressStore` 越し（UIからAmplifyを直接呼ばない）。モバイルファースト、タップ領域44px以上。機能を変えたらテストも更新。

## トークン節約（標準ルール）

- 大きなJSON・単語データを全文読まない。検索・集計・抽出・変換は **スクリプト**（下記 `data:*`）で行い、出力は必要な行だけにする。
- ファイルは必要な範囲だけ読む。`git diff` は対象を絞る。`node_modules`・`dist`・`public/data` は探索しない。
- 正常な検証結果を会話に貼らない。エラー時だけ原因調査に必要な分を取る。同じ検証を変更なしで繰り返さない。
- 軽い作業はサブエージェントを使わず直接行う。サブエージェントには最小限の情報（指示1〜2行 + ファイルパス）だけ渡し、返答は「結果3行 + 問題点」に限る。並列起動は同時3つまで。
- 全件一覧が要るときはファイル（`.work/`、gitignore済み）に保存して要約だけ報告する。報告は簡潔に。
- 長い作業は区切りで進捗を保存し（`.work/RESUME-*.txt` など）、必要なら `/compact` `/clear` をユーザーに提案する。モデルは単語生成・校閲は Sonnet、Opus は高度な判断のみ。

## 必ずユーザーの確認を取ること

- AWSリソースの作成・変更・削除（`npx ampx sandbox`、`ampx pipeline-deploy`、`aws` による変更など。費用が発生しうる）。
- `git push`、GitHubリポジトリの作成・公開設定の変更。
- 大きな依存追加（UIフレームワーク等）や ARCHITECTURE.md の方針変更。
- `docs/IDEAS.md` の機能の実装。

## public リポジトリとしての絶対ルール

- 秘密情報（AWSアクセスキー、パスワード、トークン、`.env` の中身）を **コミットしない・コードに書かない・ログに出さない**。
- 環境固有ファイル（`amplify_outputs.json`、`.amplify/`、`.env*`）は `.gitignore` 済み。コミットしない。見本が必要なら `*.example` を作る。
- `~/.aws/` や `.env` を読まない。AWS認証はユーザーが WSL 上で `aws configure sso` / `aws configure` 等で済ませる前提。
- 単語データは市販の単語帳・辞書・有料コンテンツから **コピーしない**。意味・例文は独自に作成する。
- push 前には `publish-safety-reviewer`（または `/pre-push-check`）でチェックする。

## 環境とコマンド

WSL2 (Ubuntu) の bash、Node LTS、npm。Windows のパスは使わない。

```bash
npm run dev | build | test | lint | format      # 開発サーバー(AWS不要) / 本番ビルド / Vitest / ESLint+Prettier
npm run data:check                              # 全データの検証（スキーマ・id・重複・リングサイズ）
npm run data:build                              # data/words → public/data
npm run data:status                             # レベル別（order順）の語数・達成率・次のリング番号
npm run data:dup -- <level> <候補.txt|->        # 候補語の一括重複チェック（重複だけ出力）
npm run data:import -- <level> <ring> <x.tsv> [--title 名] [--force] [--dry]   # TSV→JSON変換＋機械検証
npm run data:extract -- <level> <ring> [--out f.tsv]   # 既存リングをレビュー用TSVで出力
npm run data:patch -- <level> <ring> <fix.tsv>  # 直した語だけを反映（idは不変）
npm run data:lint -- <level> [ring]             # 既存JSONの機械チェック（正常なら1行）
npm run data:find -- [--partial] "<語>" ...     # 見出し語の検索（少数の確認用。多数は data:dup）
```

新しいスクリプトを追加したらこの一覧を更新する。スキル（`.claude/skills/`）: `/build-next` `/generate-ring` `/data-status` `/pre-push-check` `/deploy-guide`。エージェント（`.claude/agents/`）: `word-data-generator` `word-data-reviewer` `publish-safety-reviewer` `ui-reviewer`。
