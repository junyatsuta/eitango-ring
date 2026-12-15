import { LocalProgressStore } from './LocalProgressStore';
import type { ProgressStore } from './ProgressStore';

/** 環境変数 VITE_PROGRESS_STORE（local | amplify）で保存先を選ぶ。既定は local。 */
export function createProgressStore(): ProgressStore {
  const kind = import.meta.env.VITE_PROGRESS_STORE ?? 'local';
  if (kind !== 'local') {
    // amplify は Phase 3 で実装する
    console.warn(`VITE_PROGRESS_STORE=${kind} は未対応のため、ローカル保存を使います`);
  }
  return new LocalProgressStore();
}
