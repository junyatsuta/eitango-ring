---
name: deploy-guide
description: AWS Amplify Hosting へのデプロイ、本番ユーザー作成、予算アラート設定、後片付けまでをユーザーと一緒に進める案内。
disable-model-invocation: true
---

# deploy-guide — Amplify へのデプロイ案内

AWS の操作は費用や公開範囲に関わるため、**各ステップの実行前にユーザーの許可を取る**。ブラウザ（AWSコンソール）での操作はユーザーにやってもらい、手順を日本語で具体的に案内する。最新の画面や手順は Amplify 公式ドキュメントで確認してから案内する。

## 手順

1. **事前確認**
   - GitHub に public リポジトリがあり、main が push 済みか。
   - `/pre-push-check` が通っているか。
   - AWS CLI v2 が WSL に入っていて、`aws sts get-caller-identity` が成功するか（認証情報の中身は表示・記録しない）。
   - リージョン（推奨: ap-northeast-1 東京）。
2. **予算アラート**（先にやる）: AWS Budgets で月額の予算（例: 1〜5 USD）とメール通知を設定するよう案内する。
3. **Amplify Hosting と GitHub の連携**: AWS コンソール → Amplify → 新しいアプリ → GitHub → リポジトリと main ブランチを選択 → ビルド設定を確認（`npm run build` に data:build が含まれること、出力が `dist`）→ デプロイ。
4. **ビルドの確認**: ビルドログで失敗があれば、ユーザーにログを貼ってもらい原因を直す。
5. **本番ユーザーの作成**: Amplify コンソールまたは `amplify_outputs.json` からユーザープールIDを確認し、次のコマンドを案内する（メールアドレスはユーザーに入れてもらう）:
   ```bash
   aws cognito-idp admin-create-user \
     --user-pool-id <USER_POOL_ID> \
     --username <あなたのメールアドレス> \
     --user-attributes Name=email,Value=<あなたのメールアドレス> Name=email_verified,Value=true
   ```
   届いた仮パスワードでログインし、新しいパスワードを設定してもらう。
6. **動作確認**: PC とスマホでログインし、単語を外す → もう一方の端末で反映されるか確認する。
7. **セキュリティの仕上げ**: サインアップができないこと（ログイン画面にサインアップが無い、API でも作れない）を確認する。可能なら Cognito で MFA を有効にする。
8. **README に反映**: 実際にやった手順で「自分用にデプロイする手順」を更新する。
9. **後片付けの方法も案内**: 使わなくなったら Amplify コンソールでアプリを削除すると、関連リソースも削除されること。sandbox は `npx ampx sandbox delete`。
