import { LocalProgressStore } from './LocalProgressStore';
import type { ProgressStore } from './ProgressStore';

/**
 * ローカル保存の ProgressStore を作る（環境変数 VITE_PROGRESS_STORE が amplify 以外のとき）。
 * amplify モードの保存先は main.tsx が amplifyClient.ts から作る（aws-amplify を動的に読み込むため）。
 */
export function createProgressStore(): ProgressStore {
  return new LocalProgressStore();
}
