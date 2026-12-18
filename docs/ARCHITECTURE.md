# 技術構成（ARCHITECTURE）

## 1. 全体像

```
[PC / スマホのブラウザ]
   │  ログイン（Amazon Cognito）
   ▼
[AWS Amplify Hosting]  ← GitHub(public) の main ブランチへの push で自動ビルド・デプロイ
   │  静的ファイル: アプリ本体 + 単語データJSON (public/data/**)
   │
   │  学習状態の読み書き（ログイン済みトークン付き）
   ▼
[Amplify Data (AWS AppSync)] → [Amazon DynamoDB: RemovedWord（外した単語）]
```

- フロントエンド: **Vite + React + TypeScript**、React Router、CSS Modules（追加のCSSフレームワークは使わない）
- 認証・データ: **AWS Amplify Gen 2**（`amplify/` 配下に TypeScript でバックエンドを定義）
- ログインUI: `@aws-amplify/ui-react` の `Authenticator`（`hideSignUp` でサインアップ導線を隠す）
- テスト: Vitest + React Testing Library。必要に応じて Playwright（モバイル・PCのビューポートでボタン位置を検証）
- 発音: Web Speech API（`window.speechSynthesis`）。外部APIや費用は不要

## 2. ディレクトリ構成（目標）

```
eitango-ring/
├─ CLAUDE.md
├─ README.md
├─ LICENSE                      # MIT（著作権者名はユーザーに確認）
├─ amplify/                     # Amplify Gen 2 バックエンド定義
│  ├─ backend.ts
│  ├─ auth/resource.ts
│  └─ data/resource.ts
├─ data/
│  ├─ levels.json               # グループ・レベル定義（id, 名前, order, group, 目標語数）、ジャンル一覧
│  └─ words/<levelId>/ring-001.json ...   # 単語データ本体（人が編集・生成する元データ）
├─ public/data/                 # data:build が生成（.gitignore しない。デプロイ対象）
│  ├─ index.json                # レベル・リング一覧と語数
│  └─ <levelId>/ring-001.json
├─ scripts/
│  ├─ data-build.ts             # 検証して public/data へ出力
│  ├─ data-check.ts             # 検証のみ
│  └─ data-find.ts              # 見出し語の既存チェック（重複回避用）
├─ src/
│  ├─ main.tsx / App.tsx
│  ├─ pages/                    # LevelList, RingList, Study, SpotCheck, Removed, Flagged
│  ├─ components/
│  ├─ lib/
│  │  ├─ words.ts               # 単語データの取得（fetch + キャッシュ）
│  │  ├─ speech.ts              # 発音
│  │  └─ progress/
│  │     ├─ ProgressStore.ts    # インターフェース
│  │     ├─ LocalProgressStore.ts    # localStorage 実装（開発・AWSなしで動作）
│  │     └─ AmplifyProgressStore.ts  # Amplify Data 実装（本番）
│  └─ types.ts
└─ docs/
```

`public/data/` は **ビルド時に生成し、コミットしない**（`.gitignore` 済み。Phase 1 で決定）。`npm run dev` と `npm run build` が最初に `data:build` を実行する。スキーマ（zod）は `src/lib/schema.ts`、検証・検索・出力の本体は `scripts/lib/data.ts` にある。

## 3. 学習状態の保存（ProgressStore）

UI は `ProgressStore` だけに依存する。

```ts
interface ProgressStore {
  // 外した単語
  listRemoved(): Promise<RemovedEntry[]>;           // 全件（1ユーザー分なので数千件規模）
  remove(ref: WordRef, direction: Direction): Promise<void>;   // checkStage=0, nextCheckAt=外した日時+7日。同じ方向のあやしい印も外す
  restore(wordId: string, direction: Direction): Promise<void>; // 元のリングに戻す（レコード削除）
  recordCheck(wordId: string, direction: Direction, remembered: boolean): Promise<void>;
  //   remembered=true : checkStage を進め nextCheckAt を更新（0→+30日, 1→+90日, 2→ mastered=true, nextCheckAt=null）
  //   remembered=false: restore と同じ
  // あやしい印
  listFlagged(): Promise<FlaggedEntry[]>;
  setFlag(ref: WordRef, direction: Direction, flagged: boolean): Promise<void>;
  subscribe?(cb: () => void): () => void;           // 他端末の変更反映（任意）
}
type WordRef = { wordId: string; levelId: string; ring: number };
type Direction = 'en-ja' | 'ja-en';   // 英→日 / 日→英。記録は方向ごとに別々
type RemovedEntry = WordRef & {
  direction: Direction;
  removedAt: string;
  checkStage: 0 | 1 | 2 | 3;      // 合格済みのチェック回数
  nextCheckAt: string | null;     // null = 完全に覚えた
};
type FlaggedEntry = WordRef & { direction: Direction; flaggedAt: string };
```

- チェック間隔（7日 / 30日 / 90日）と1回の最大出題数（20語）は `src/lib/progress/schedule.ts` に定数としてまとめ、テストする。
- 端末ローカルの状態（シャッフル設定、周の途中位置、シャッフル済みの順番）は `ProgressStore` とは別の `src/lib/session.ts` で localStorage に保存する。

- 環境変数 `VITE_PROGRESS_STORE=local | amplify` で切り替える。`local` なら AWS なしで全機能を試せる。
- 外す・戻すは **楽観的更新**（先に画面へ反映し、失敗したら戻してエラー表示）。
- 記録は方向（英→日 / 日→英）ごとに別々。`list*()` は両方向を返し、`ProgressContext` がいま選んでいる方向（`direction`、端末ごとに保存）の分だけを画面に渡す。方向を持たない古い記録は英→日として読む。
- 起動時に `listRemoved()` を1回取得してメモリに持ち、「残り数」は「リングの総語数 − 外した数」で計算する。

### 画面まわりの実装メモ（Phase 2）

- ルーティング: `/`（レベル選択）、`/levels/:levelId`（リング選択）、`/levels/:levelId/rings/:ring`（学習。`?mode=flagged` で「あやしいだけで回す」）、`/check`（抜き打ちチェック）、`/removed`、`/flagged`。
- 学習状態は `src/lib/progress/ProgressContext.tsx` がメモリに持ち、更新ロジックは純粋関数（`logic.ts`）として保存先の実装と共有する。
- 「周」の状態（順番・現在位置・この周で外した数など）は `src/lib/lap.ts`、端末への保存は `src/lib/session.ts`。
- 学習画面と抜き打ちチェック画面は共通の枠 `src/components/StudyFrame.tsx` を使う。画面下部の主ボタンは `BottomBar.tsx` の **1つの button 要素** で、ラベルだけを切り替える（位置を動かさないため、ここにボタンを追加しない）。
- この2画面は **画面全体（document）をスクロールさせない**（`Page` の `footer`: 高さ `100dvh` の縦並びで、カード領域だけがスクロールする）。スマホのアドレスバーの伸縮や、PC のスクロールバーの有無で主ボタンが動かないようにするため。
- キーボード操作は `src/hooks/useShortcuts.ts`。Space / Enter は、Tab キーで移動してきたボタン以外では常に主ボタンとして働く。
- 保存（`ProgressStore` の呼び出し）は `ProgressContext` が1件ずつ順番に実行する。
- 単語データは `src/lib/words.ts` が取得・キャッシュし、画面は `useLoaded()` + Suspense で待つ。

## 4. Amplify Gen 2 の要点

### 認証（amplify/auth/resource.ts, backend.ts）
- メールアドレスでログイン。
- **自己サインアップを無効化**: `defineAuth` だけではできないので、`backend.ts` で CFn をオーバーライドする:
  `backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = { allowAdminCreateUserOnly: true };`
  （実装時に Amplify 公式ドキュメントで最新の書き方を確認すること）
- ユーザー作成は AWS コンソール（Cognito のユーザープール →「ユーザーを作成」）で行う。手順は README / `/deploy-guide` に書く（AWS CLI は使わない方針）。

### データ（amplify/data/resource.ts）
- モデル `RemovedWord`: `wordId`, `levelId`, `ring`, `direction`, `removedAt`, `checkStage`, `nextCheckAt`。認可は `allow.owner()`。
- モデル `FlaggedWord`: `wordId`, `levelId`, `ring`, `direction`, `flaggedAt`。認可は `allow.owner()`。
- `direction` は `en-ja` | `ja-en`。日→英モード追加前の行は null で、英→日として扱う（データの移行は不要）。
- 同じユーザーが同じ `wordId`・同じ方向を二重に持たないようにする（戻す→外すの繰り返しで重複しない設計に）。
- 将来の学習ログ（IDEAS.md）用のモデルは、承認されるまで作らない。

### ビルドと切り替え
- `amplify.yml`: Amplify Hosting のビルド設定。backend は `ampx pipeline-deploy`、frontend は `npm run build`。
- Amplify コンソールの環境変数に `VITE_PROGRESS_STORE=amplify` を設定すると、本番は Amplify 保存＋ログイン画面になる。未設定ならローカル保存（AWS 不要）。
- amplify モードのコードは動的 import で分離しており、ローカル保存のビルドには `aws-amplify` が入らない。
- 重複防止は DynamoDB の一意キーではなく `AmplifyProgressStore` が行う（既存の同じ `wordId` を消してから作る）。

### 環境固有ファイル
- `amplify_outputs.json` はデプロイ時に生成される接続情報（ローカルで amplify モードを試すときは、デプロイ後に Amplify コンソールからダウンロードして置く）。**コミットしない**（`.gitignore` 済み）。
- Amplify Hosting 上ではビルド時に自動生成される。

### levels.json の形式

- `groups`: 画面の表示グループ（`id`・`name`・`displayOrder`）。
- `levels`: `order` は重複ルールの優先順＝難易度順（画面では「オススメの学習順」として表示する）、`group` は `groups` の id。
- `genres`: ジャンル別レベルのジャンル一覧。
- `data:check` が「全レベルに定義済みの group がある」「order が 1〜レベル数で重複・欠番なし」「group の id・displayOrder が重複しない」を検証する。
- `public/data/index.json` は `groups`（displayOrder 順）と `levels`（order 順）を持つ。画面は group ごとにレベルをまとめ、グループ内は order 順に表示する。

## 5. 単語データの配信

- 単語データはユーザー間共通・公開OKのため、静的JSONとして配信（DynamoDB には入れない）。
- 画面表示に必要な分だけ取得する: トップでは `index.json`（語数だけ）、学習画面では該当リングのJSONのみ。
- 外れた単語一覧では、必要なリングのJSONをまとめて取得する。

## 6. 費用と安全

- 個人利用の規模なら Amplify Hosting / AppSync / DynamoDB / Cognito の費用はごく小さい。README で AWS Budgets による予算アラート設定を案内する。
- GitHub Actions は Phase 4 時点では使わない（Amplify Hosting の GitHub 連携でデプロイ）。将来使う場合は OIDC を使い、IAMロールの信頼ポリシーを自分のリポジトリ・ブランチに限定する。
