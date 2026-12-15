// 学習状態の更新ロジック（純粋関数）。保存先の実装と、画面の楽観的更新の両方で使う。
import type { WordRef } from '../../types';
import type { FlaggedEntry, RemovedEntry } from './ProgressStore';
import { advanceCheck, firstCheckAt } from './schedule';

export type ProgressData = { removed: RemovedEntry[]; flagged: FlaggedEntry[] };

export const EMPTY_PROGRESS: ProgressData = { removed: [], flagged: [] };

function pickRef(ref: WordRef): WordRef {
  return { wordId: ref.wordId, levelId: ref.levelId, ring: ref.ring };
}

export function applyRemove(data: ProgressData, ref: WordRef, now: Date): ProgressData {
  const entry: RemovedEntry = {
    ...pickRef(ref),
    removedAt: now.toISOString(),
    checkStage: 0,
    nextCheckAt: firstCheckAt(now),
  };
  return {
    removed: [...data.removed.filter((e) => e.wordId !== ref.wordId), entry],
    flagged: data.flagged.filter((e) => e.wordId !== ref.wordId),
  };
}

export function applyRestore(data: ProgressData, wordId: string): ProgressData {
  return { ...data, removed: data.removed.filter((e) => e.wordId !== wordId) };
}

export function applyRecordCheck(
  data: ProgressData,
  wordId: string,
  remembered: boolean,
  now: Date,
): ProgressData {
  if (!remembered) return applyRestore(data, wordId);
  return {
    ...data,
    removed: data.removed.map((e) =>
      e.wordId === wordId ? { ...e, ...advanceCheck(e.checkStage, now) } : e,
    ),
  };
}

export function applySetFlag(
  data: ProgressData,
  ref: WordRef,
  flagged: boolean,
  now: Date,
): ProgressData {
  const rest = data.flagged.filter((e) => e.wordId !== ref.wordId);
  if (!flagged) return { ...data, flagged: rest };
  const existing = data.flagged.find((e) => e.wordId === ref.wordId);
  if (existing) return data;
  return { ...data, flagged: [...rest, { ...pickRef(ref), flaggedAt: now.toISOString() }] };
}
