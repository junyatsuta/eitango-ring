# CLAUDE.md — 英単語リング（eitango-ring）

このファイルは Claude Code がこのリポジトリで作業するときの指示書です。作業を始める前に必ず全文を読んでください。

## プロジェクト概要

紙の「単語カード（リング）」をWebで再現する、個人用の英単語学習サイト。
- 単語を最大100語ずつの「リング」に分け、覚えた単語はリングから「外す」ことができる。
- 外した単語は「外れた単語一覧」で確認でき、「戻す」で元のリングに戻せる。外した単語は 7日 / 30日 / 90日後に抜き打ちチェックされる。
- リングは一周したら終了（循環しない）。シャッフル、「あやしい」印、PCのキーボード操作に対応する。
- PCとスマホのブラウザから使え、学習状態（外した単語）はクラウドに保存して端末間で同期する。
- リポジトリは **GitHub で public** に公開する。他の人が clone して、自分のAWSアカウントに自分専用のサイトを立ち上げられるようにする。

## 最初に読むドキュメント（この順）

1. `docs/SPEC.md` — 機能・画面仕様（ユーザーの要望そのもの。最優先）
2. `docs/ARCHITECTURE.md` — 技術構成・ディレクトリ構成・データの置き場所
3. `docs/DATA_SPEC.md` — 単語データの形式・レベル定義・重複ルール・生成手順
4. `docs/ROADMAP.md` — 作業フェーズとチェックリスト（進捗管理）
5. `docs/IDEAS.md` — 追加機能の候補（**ユーザーの承認なしに実装しない**）

## 作業の進め方

- ユーザーが「作り始めて」「続きをやって」「次へ進めて」などと言ったら、`docs/ROADMAP.md` の **最初の未完了タスク** から着手する（`/build-next` スキルと同じ動き）。
- 1タスク終えるごとに `docs/ROADMAP.md` のチェックボックスを更新する。
- 1フェーズが終わったら、何ができたか・どう動作確認するかをユーザーに日本語で短く報告し、次のフェーズに進んでよいか確認する。
- 仕様が曖昧な点・矛盾する点は、推測で大きく作り込まず、ユーザーに質問する。小さな判断は妥当な方を選び、報告で触れる。
- ユーザーへの返答・コミットメッセージ・ドキュメントは **日本語**。コード中の識別子は英語、コメントは日本語でよい。

## 必ずユーザーの確認を取ること

- AWSリソースを作る・変更する・削除する操作（`npx ampx sandbox`、`ampx pipeline-deploy`、`aws` コマンドによる変更など）。費用が発生しうるため。
- `git push`、GitHubリポジトリの作成や公開設定の変更。
- 依存パッケージの大きな追加（UIフレームワーク等）や、ARCHITECTURE.md の方針変更。
- `docs/IDEAS.md` の機能の実装。

## public リポジトリとしての絶対ルール

- 秘密情報（AWSアクセスキー、パスワード、トークン、`.env` の中身）を **コミットしない・コードに書かない・ログに出さない**。
- 環境固有ファイル（`amplify_outputs.json`、`.amplify/`、`.env*`）は `.gitignore` 済み。これらをコミットしない。見本が必要なら `*.example` を作る。
- `~/.aws/` や `.env` を読まない。AWS認証はユーザーが WSL 上で `aws configure sso` / `aws configure` 等で済ませる前提。
- 単語データは市販の単語帳・辞書・有料コンテンツから **コピーしない**。意味・例文は独自に作成する（`docs/DATA_SPEC.md` 参照）。
- push 前には `publish-safety-reviewer` エージェント（または `/pre-push-check`）でチェックする。

## 環境

- Windows + WSL2 (Ubuntu) 上の VSCode（Remote - WSL）で作業する。リポジトリは WSL 側のファイルシステム（例: `~/projects/eitango-ring`）に置く。
- Node.js は LTS（nvm で導入）。パッケージマネージャは npm。
- コマンドは WSL の bash で実行する。Windows のパス（`C:\...`）は使わない。

## よく使うコマンド（Phase 0 完了後に実在するもの）

```bash
npm run dev          # 開発サーバー（ローカル保存モード、AWS不要）
npm run build        # 本番ビルド（単語データのビルドも含む）
npm run test         # 単体テスト（Vitest）
npm run lint         # ESLint + Prettier のチェック
npm run format       # Prettier で整形
npm run data:build   # data/words → public/data へ検証しつつ出力
npm run data:check   # 単語データの検証のみ（スキーマ・重複・リングサイズ）
npm run data:find -- "<headword>"  # 既存データにその見出し語があるか検索（複数指定可、--partial で部分一致）
```

新しいスクリプトを追加したら、この一覧を更新する。

## スキルとエージェント

スキル（`.claude/skills/`、スラッシュコマンドで呼べる）:
- `/build-next` — ROADMAP の次のタスクを進める
- `/generate-ring <levelId> [ringNo]` — 単語データを1リング分生成→検証→レビュー
- `/data-status` — レベル別・リング別の単語数と、目標数に対する進捗を表示
- `/pre-push-check` — public 公開前の安全チェック
- `/deploy-guide` — AWS Amplify へのデプロイと初期ユーザー作成の案内

エージェント（`.claude/agents/`）:
- `word-data-generator` — 単語データ（1リング分）を作る
- `word-data-reviewer` — 生成済みデータの正確さ・重複・自然さを点検する
- `publish-safety-reviewer` — 秘密情報・環境固有ファイル・権利的に問題あるデータの混入を点検する
- `ui-reviewer` — スマホ/PCでの操作性、特に「答え」「次へ」ボタン位置の固定を点検する

## コーディング規約（要点）

- TypeScript strict。`any` は避ける。
- 学習状態の保存は `ProgressStore` インターフェース越しに行い、UI から Amplify を直接呼ばない（ARCHITECTURE.md 参照）。
- UI はモバイルファースト。タップ領域は 44px 以上。
- 機能を追加・変更したらテストも追加・更新する。
