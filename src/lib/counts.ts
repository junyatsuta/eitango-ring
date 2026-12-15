// 「残り / 全部」「あやしい n語」の集計
import type { WordRef } from '../types';

export function ringKey(levelId: string, ring: number): string {
  return `${levelId}:${ring}`;
}

export type Counts = {
  byLevel: Map<string, number>;
  byRing: Map<string, number>;
};

export function countRefs(refs: readonly WordRef[]): Counts {
  const byLevel = new Map<string, number>();
  const byRing = new Map<string, number>();
  for (const ref of refs) {
    byLevel.set(ref.levelId, (byLevel.get(ref.levelId) ?? 0) + 1);
    const key = ringKey(ref.levelId, ref.ring);
    byRing.set(key, (byRing.get(key) ?? 0) + 1);
  }
  return { byLevel, byRing };
}

/** 残り数 = 総語数 − 外した数（データ側の語が減っていても負にしない） */
export function remaining(total: number, removedCount: number | undefined): number {
  return Math.max(0, total - (removedCount ?? 0));
}
