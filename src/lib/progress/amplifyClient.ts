// Amplify の設定とクライアント生成。aws-amplify を読み込むのは amplify モードのときだけ（動的 import）。
import type { Schema } from '../../../amplify/data/resource';
import { AmplifyProgressStore, type AmplifyModels } from './AmplifyProgressStore';

// amplify_outputs.json は sandbox / デプロイ時に生成される（コミットしない）。無いビルドでも失敗しないよう glob で読む。
const outputsFiles = import.meta.glob('../../../amplify_outputs.json', {
  import: 'default',
});

export async function createAmplifyStore(): Promise<AmplifyProgressStore> {
  const load = Object.values(outputsFiles)[0];
  if (!load) {
    throw new Error(
      'amplify_outputs.json がありません。Amplify でデプロイしたビルドか、ダウンロードした amplify_outputs.json が必要です。',
    );
  }
  const [{ Amplify }, { generateClient }, outputs] = await Promise.all([
    import('aws-amplify'),
    import('aws-amplify/data'),
    load(),
  ]);
  Amplify.configure(outputs as Parameters<typeof Amplify.configure>[0]);
  const client = generateClient<Schema>();
  // 生成クライアントの型は厳密すぎる（checkStage が number 等）ので、ストアが使う最小の形として扱う
  return new AmplifyProgressStore(client.models as unknown as AmplifyModels);
}
