// 学習状態の更新ロジック（純粋関数）。保存先の実装と、画面の楽観的更新の両方で使う。
import type { Direction, WordRef } from '../../types';
import type { FlaggedEntry, RemovedEntry } from './ProgressStore';
import { advanceCheck, firstCheckAt } from './schedule';

export type ProgressData = { removed: RemovedEntry[]; flagged: FlaggedEntry[] };

export const EMPTY_PROGRESS: ProgressData = { removed: [], flagged: [] };

function pickRef(ref: WordRef): WordRef {
  return { wordId: ref.wordId, levelId: ref.levelId, ring: ref.ring };
}

/** 同じ単語・同じ方向の記録か */
function same(e: { wordId: string; direction: Direction }, wordId: string, direction: Direction) {
  return e.wordId === wordId && e.direction === direction;
}

export function applyRemove(
  data: ProgressData,
  ref: WordRef,
  direction: Direction,
  now: Date,
): ProgressData {
  const entry: RemovedEntry = {
    ...pickRef(ref),
    direction,
    removedAt: now.toISOString(),
    checkStage: 0,
    nextCheckAt: firstCheckAt(now),
  };
  return {
    removed: [...data.removed.filter((e) => !same(e, ref.wordId, direction)), entry],
    flagged: data.flagged.filter((e) => !same(e, ref.wordId, direction)),
  };
}

export function applyRestore(
  data: ProgressData,
  wordId: string,
  direction: Direction,
): ProgressData {
  return { ...data, removed: data.removed.filter((e) => !same(e, wordId, direction)) };
}

export function applyRecordCheck(
  data: ProgressData,
  wordId: string,
  direction: Direction,
  remembered: boolean,
  now: Date,
): ProgressData {
  if (!remembered) return applyRestore(data, wordId, direction);
  return {
    ...data,
    removed: data.removed.map((e) =>
      same(e, wordId, direction) ? { ...e, ...advanceCheck(e.checkStage, now) } : e,
    ),
  };
}

export function applySetFlag(
  data: ProgressData,
  ref: WordRef,
  direction: Direction,
  flagged: boolean,
  now: Date,
): ProgressData {
  const rest = data.flagged.filter((e) => !same(e, ref.wordId, direction));
  if (!flagged) return { ...data, flagged: rest };
  if (rest.length !== data.flagged.length) return data;
  return {
    ...data,
    flagged: [...rest, { ...pickRef(ref), direction, flaggedAt: now.toISOString() }],
  };
}

/** 指定した方向の記録だけにする（画面はいま選んでいる方向の分だけを扱う） */
export function forDirection(data: ProgressData, direction: Direction): ProgressData {
  return {
    removed: data.removed.filter((e) => e.direction === direction),
    flagged: data.flagged.filter((e) => e.direction === direction),
  };
}
