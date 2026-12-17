import { defineAuth } from '@aws-amplify/backend';

/** メールアドレスでログイン。自己サインアップの無効化は backend.ts で行う。 */
export const auth = defineAuth({
  loginWith: { email: true },
});
