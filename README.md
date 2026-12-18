# 英単語リング（eitango-ring）

紙の単語カードの「リング」を Web で再現した、自分専用の英単語学習サイトです。
覚えた単語はリングから「外し」、忘れたら「戻す」ことができます。PC とスマホで学習状態が同期します。

> 仕様は [docs/SPEC.md](docs/SPEC.md)、進捗は [docs/ROADMAP.md](docs/ROADMAP.md) を参照してください。

## できること

- 単語を最大100語ずつの「リング」に分けて学習する（20レベル）
- 覚えた単語はリングから「外す」。外した単語は 7日 / 30日 / 90日後に抜き打ちチェック
- 自信がない単語に「あやしい」印を付け、印の付いた単語だけで回す
- シャッフル、日→英モード（意味を見て単語を思い出す）、発音（ブラウザの音声合成）、PC のキーボード操作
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

> 単語データは全20レベル・約2.3万語を収録しています（意味・例文は独自に作成したものです）。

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

AWS のデプロイは AWS コンソール（ブラウザ）だけで行えます。AWS CLI は不要です。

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

AWS CLI は使わず、AWS コンソール（ブラウザ）だけで行います。リージョンは ap-northeast-1（東京）がおすすめです。
Amplify Gen 2 の画面は変わることがあります。違う場合は [公式ドキュメント](https://docs.amplify.aws/) を参照してください。

1. **予算アラートを先に設定する**: 請求とコスト管理 → Budgets → 予算を作成 → コスト予算（月次、例: 5 USD）→ メール通知。個人利用ならほぼ無料の範囲ですが、念のため。
2. **リポジトリを用意する**: このリポジトリを自分の GitHub に fork（または clone して自分のリポジトリに push）する。
3. **Amplify Hosting と連携する**: AWS コンソール → AWS Amplify → 新しいアプリ → GitHub → リポジトリと `main` ブランチを選ぶ。ビルド設定はリポジトリの `amplify.yml` が使われます。
4. **環境変数を設定する**: 同じ画面（または ホスティング → 環境変数）に `VITE_PROGRESS_STORE` = `amplify` を追加して、保存してデプロイ。初回はバックエンド（Cognito・AppSync・DynamoDB）の作成を含むため数分かかります。
5. **リライト設定を確認する**: Amplify → ホスティング → リライトとリダイレクト に、初期設定の `/<*>` → `/index.html`（`404-200`）があれば、そのままで構いません（存在しないパスをアプリの画面に回すため、`/levels/hs1` を直接開いたり再読み込みしたりできます）。無ければ同じ内容を追加します。
6. **自分のユーザーを1人作る**: サインアップは無効なので、コンソールで作ります。Cognito → ユーザープール（アプリ名が付いたもの）→ ユーザー → ユーザーを作成 → メールアドレスを入力、「メールアドレスを検証済みとしてマーク」にチェック、仮パスワードを設定。
7. **ログインする**: デプロイされた URL を開き、メールアドレスと仮パスワードでログインして、新しいパスワードを設定します。他人はユーザーを作れないので使えません。ログイン画面が出ずにいきなりレベル一覧が出る場合は、環境変数 `VITE_PROGRESS_STORE` が設定されていません（ローカル保存のまま動いています）。設定して再デプロイしてください。

**費用について**: 個人1人が使う程度なら、Amplify Hosting・Cognito・AppSync・DynamoDB はほぼ無料枠〜数十円/月に収まる想定ですが、無料枠の条件はアカウントや時期で変わります。必ず手順1の予算アラートを設定し、請求を確認してください。

使わなくなったら、Amplify のアプリ設定 → 全般 → 「アプリを削除」で、関連リソースも削除されます（CloudFormation に残っていないか確認してください）。

ローカルで amplify モードを試す場合は、デプロイ後に Amplify コンソールから `amplify_outputs.json` をダウンロードしてリポジトリ直下に置き、`VITE_PROGRESS_STORE=amplify npm run dev` で起動します（`amplify_outputs.json` はコミットしないでください）。

## ライセンス

[MIT](LICENSE)
