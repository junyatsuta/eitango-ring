# ROADMAP（作業フェーズとチェックリスト）

Claude Code は上から順に、最初の未完了 `[ ]` から作業する。完了したら `[x]` にする。
フェーズの区切りではユーザーに報告し、次へ進む許可をもらう。

## Phase 0: プロジェクト初期化
- [x] 前提ツールの確認（`node -v` が LTS、`npm -v`、`git --version`）。足りなければ README の手順をユーザーに案内する
- [x] Vite + React + TypeScript でプロジェクトを作成（既存の docs/、.claude/、CLAUDE.md は消さない）
- [x] ESLint / Prettier / Vitest / React Testing Library を設定し、`npm run lint` `npm run test` が通る
- [x] React Router を導入し、6画面（レベル選択 / リング選択 / 学習 / 抜き打ちチェック / 外れた単語一覧 / あやしい単語一覧）の空ページとルーティングを作る
- [x] `.gitignore` を確認（node_modules, dist, .env*, amplify_outputs.json, .amplify など）
- [x] LICENSE（MIT）を作る。著作権者名をユーザーに確認する
- [x] README.md をプロジェクトの説明・セットアップ手順に更新
- [x] `git init` と最初のコミット（push はしない）

## Phase 1: 単語データの仕組み
- [x] `data/levels.json`（19レベル、ジャンル一覧、目標語数）を DATA_SPEC.md どおりに作る
- [x] 型定義（`src/types.ts`）と JSON スキーマ検証（zod 等）
- [x] `scripts/data-check.ts`: スキーマ、id 一意性、id 形式、リングサイズ、レベル間の重複（見出し語＋語義の近さ）を検証
- [x] `scripts/data-find.ts`: 見出し語で全レベルを検索して、レベル・語義を表示
- [x] `scripts/data-build.ts`: 検証して `public/data/index.json` と各リングJSONを出力。`npm run build` から呼ばれるようにする
- [x] 動作確認用サンプルデータ: `hs1` ring-001 を10語程度、`genre` の「野菜」を10語程度（本番データ生成は Phase 5）
- [x] スクリプトのテスト

## Phase 2: 画面（ローカル保存モード、AWS不要）
- [x] `ProgressStore` インターフェース（外す・戻す・抜き打ちチェック・あやしい印）と `LocalProgressStore`（localStorage）、チェック間隔の `schedule.ts`、端末ローカル状態の `session.ts`
- [x] レベル選択画面: 19レベル＋「残り / 全部」＋進捗バー＋外れた単語一覧・あやしい単語一覧へのリンク
- [x] リング選択画面: リングごとの「残り / 全部」「あやしい n語」、ジャンル名表示、完了表示、シャッフル ON/OFF、「あやしいだけで回す」
- [x] 学習画面: 見出し語のみ表示 → 答え（IPA、品詞、最大3語義、例文と和訳）
- [x] 「答え」⇔「次へ」を **同じ位置の同じボタン** で切り替え（画面下部固定）
- [x] 「外す」（答え表示中のみ、離れた位置）＋「取り消す」通知
- [x] **一周したら終了**: 終了画面（この周で外した数など）→「次へ」でリング選択に戻る。途中位置の保存と「続きから / 最初から」。全部外したときの完了表示
- [x] シャッフル（周の開始時に並べ替え、周の間は順番を固定・保存）
- [x] 「あやしい」印のトグルと表示、外したら印を解除、あやしい単語一覧
- [x] 「発音」ボタン（Web Speech API、非対応時は非表示）
- [x] キーボード操作（Space/Enter, X, M, P, R, Esc、ショートカット一覧の表示）
- [x] 外れた単語一覧: 新しい順、レベル・リング絞り込み、答え表示、次回チェック日の表示、「戻す」
- [x] 抜き打ちチェック: トップに期限到来数を表示、チェック画面（答え →「覚えてた」は同じ位置 /「忘れてた（戻す）」は離れた位置）、最大20語、終了画面。日付を操作できるテストで 7日 / 30日 / 90日 の進み方を検証
- [x] レスポンシブ確認（スマホ縦 375px / PC 1280px）。`ui-reviewer` エージェントで点検
- [x] 主要コンポーネントのテスト（ボタン位置が状態で変わらないこと、一周で終了すること、シャッフルの順番が周の間保たれること、キーボード操作を含む）

## Phase 3: AWS バックエンドのコード（Amplify Gen 2）※AWS CLI は使わない方針。デプロイはユーザーが AWS コンソールで行う
- [x] 方針決定: AWS CLI・`ampx sandbox` は使わない。ユーザーが GitHub 連携＋Amplify コンソールでデプロイし、Cognito のユーザー作成もコンソールで行う（手順は Phase 4 の `/deploy-guide`）
- [x] Amplify 関連の依存を追加（`aws-amplify`、`@aws-amplify/ui-react`、`@aws-amplify/backend`、`@aws-amplify/backend-cli`、`aws-cdk-lib`、`constructs`）
- [x] `amplify/` に auth（メールログイン、自己サインアップ無効）と data（RemovedWord, FlaggedWord, owner 認可）を定義し、`tsc` で型を通す
- [x] `amplify.yml`（Amplify Hosting のビルド設定: backend は `ampx pipeline-deploy`、frontend は `npm run build`）を作成
- [x] `AmplifyProgressStore` を実装し、`VITE_PROGRESS_STORE` で切り替え（Amplify の呼び出しをモックしたテストを書く）
- [x] `Authenticator`（`hideSignUp`）でログイン画面、ログアウトボタン（amplify モードのときだけ有効。local は今まで通り AWS なしで動く）
- 実機での動作確認は、Phase 4 のデプロイ後にユーザーが本番環境で行う（sandbox は使わない）

## Phase 4: 公開とデプロイ ※push・AWS操作はユーザー確認必須
- [x] `/pre-push-check`（publish-safety-reviewer）で公開前チェック
- [x] GitHub に public リポジトリを作成して push（ユーザーが行うか、許可を得て `gh` で実行）。Secret scanning / Push protection を有効化するよう案内
- [x] `/deploy-guide` に沿って Amplify Hosting と GitHub を連携し、main を自動デプロイ
- [x] Amplify Hosting に SPA 用のリライト（存在しないパスを `/index.html` に 200 で返す）を設定する（React Router の BrowserRouter を使っているため、`/levels/hs1` などを直接開いたり再読み込みしたときに必要）
- [x] 本番の Cognito にユーザー本人を作成、ログイン確認
- [x] AWS Budgets の予算アラート設定を案内
- [x] README に「clone して自分用にデプロイする手順」を完成させる

## Phase 5: 単語データの本生成（長期・複数セッション）
- [x] レベル順（order 1 → 19）に `/generate-ring` で1リングずつ生成。進捗は `/data-status` で確認（全20レベル・22,867語。語彙の在庫に合わせて、目標語数を現在の実数で確定済み）
- [ ] 各レベル完了時に `word-data-reviewer` でレベル全体を点検（重複・難易度の妥当性）
- [ ] 生成したデータはこまめにコミット

> Phase 5 は Phase 1 完了後ならいつでも並行して始めてよい（ユーザーの指示があれば）。

## Phase 6: 追加機能（IDEAS.md からユーザーが承認したもの）
- [x] 逆方向モード（日→英）（SPEC 3.3 の 13）
- [ ] （承認された項目をここに追加する）
