import { a, defineData, type ClientSchema } from '@aws-amplify/backend';

/**
 * 学習状態のモデル。認可は owner（ログインしたユーザー本人だけが読み書きできる）。
 * 同じ wordId が重複しないようにする処理は AmplifyProgressStore 側で行う。
 */
const schema = a.schema({
  RemovedWord: a
    .model({
      wordId: a.string().required(),
      levelId: a.string().required(),
      ring: a.integer().required(),
      removedAt: a.string().required(),
      checkStage: a.integer().required(),
      nextCheckAt: a.string(),
    })
    .authorization((allow) => [allow.owner()]),
  FlaggedWord: a
    .model({
      wordId: a.string().required(),
      levelId: a.string().required(),
      ring: a.integer().required(),
      flaggedAt: a.string().required(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
