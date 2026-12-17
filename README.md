# 英単語リング（eitango-ring）

紙の単語カードの「リング」を Web で再現した、自分専用の英単語学習サイトです。
覚えた単語はリングから「外し」、忘れたら「戻す」ことができます。PC とスマホで学習状態が同期します。

> このリポジトリは開発中です。仕様は [docs/SPEC.md](docs/SPEC.md)、進捗は [docs/ROADMAP.md](docs/ROADMAP.md) を参照してください。

## できること

- 単語を最大100語ずつの「リング」に分けて学習する（20レベル）
- 覚えた単語はリングから「外す」。外した単語は 7日 / 30日 / 90日後に抜き打ちチェック
- 自信がない単語に「あやしい」印を付け、印の付いた単語だけで回す
- シャッフル、発音（ブラウザの音声合成）、PC のキーボード操作
- 学習状態はクラウド（AWS Amplify）に保存し、PC とスマホで同期（AWS なしのローカル保存モードでも全機能を試せます）

## 技術構成

Vite + React + TypeScript / React Router / CSS Modules / Vitest。バックエンドは AWS Amplify Gen 2（Cognito + AppSync + DynamoDB）。
詳しくは [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を参照してください。

## すぐに動かす（AWS 不要・ローカル保存モード）

Node.js LTS と npm が入っていれば、次のコマンドだけで動きます。学習状態はブラウザの localStorage に保存されます。

```bash
npm install
npm run dev        # http://localhost:5173 を開く
```

PC では キーボードでも操作できます（Space / Enter: 答え ⇔ 次へ、X: 外す、M: あやしい、P: 発音、Esc: 戻る、?: 一覧）。

> 現在の単語データは動作確認用のサンプル（高校1年生レベル 10語、ジャンル別「野菜」10語）だけです。本番データは今後追加します。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー（ローカル保存モード） |
| `npm run build` | 本番ビルド（`dist/` に出力） |
| `npm run test` | 単体テスト（Vitest） |
| `npm run lint` | ESLint と Prettier のチェック |
| `npm run format` | Prettier で整形 |
| `npm run data:check` | 単語データの検証（スキーマ・id・重複・リングサイズ） |
| `npm run data:build` | 単語データを検証して `public/data/` に出力（`dev` / `build` が自動で実行） |
| `npm run data:find -- "<見出し語>"` | 既存データにその見出し語があるか検索 |

## 開発の始め方（Windows + WSL + VSCode + Claude Code）

### 1. 前提ツール（初回のみ）

WSL（Ubuntu）のターミナルで:

```bash
# 基本ツール
sudo apt update && sudo apt install -y git curl unzip

# Node.js LTS（nvm 経由）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
source ~/.bashrc
nvm install --lts
node -v && npm -v

# Git の初期設定（未設定なら）
git config --global user.name  "あなたの名前"
git config --global user.email "あなたのメールアドレス"
```

AWS CLI v2 は Phase 3（AWS 連携）で必要になります。その時点で Claude Code が案内します。

VSCode（Windows 側）には次の拡張機能を入れておきます:
- **WSL**（ms-vscode-remote.remote-wsl）
- **Claude Code**（WSL に接続した状態で、WSL 側にインストール）

### 2. このフォルダを WSL 側に置く

速度とトラブル回避のため、`/mnt/c/...` ではなく WSL のホーム配下に置きます。

```bash
mkdir -p ~/projects
cd ~/projects
# ダウンロードした zip を展開（Windows のダウンロードフォルダの例）
unzip /mnt/c/Users/<Windowsのユーザー名>/Downloads/eitango-ring.zip
cd eitango-ring
code .
```

### 3. Claude Code に作り始めてもらう

VSCode で Claude Code のパネルを開き、次のように指示します:

```
CLAUDE.md を読んで、ROADMAP に沿って作り始めてください
```

または `/build-next` と入力します。以降は「続きをやって」や `/build-next` で次のタスクに進みます。

| コマンド | 内容 |
|---|---|
| `/build-next` | ROADMAP の次のタスクを進める |
| `/generate-ring hs1` | 単語データを1リング分生成（検証・レビュー込み） |
| `/data-status` | 単語データの進捗表示 |
| `/pre-push-check` | GitHub 公開前の安全チェック |
| `/deploy-guide` | AWS Amplify へのデプロイ案内 |

## 自分用にデプロイする（clone して使う人向け）

Phase 4 で手順を完成させます。概要:
1. このリポジトリを fork / clone する
2. AWS Amplify Hosting で自分のリポジトリを連携してデプロイする
3. Cognito に自分のユーザーを1人作成する（サインアップは無効なので他人は使えません）
4. AWS Budgets で予算アラートを設定する

## ライセンス

[MIT](LICENSE)
