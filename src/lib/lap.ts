// 「周」の管理（SPEC 3.3 の 8, 11）。リングは循環せず、残っている単語を一周したら終了する。
import type { Word } from '../types';

export type LapMode = 'all' | 'flagged';

/** 1周分の状態（端末ごとにローカル保存する） */
export type LapState = {
  /** この周で出す単語 id の順番（周の間は固定） */
  order: string[];
  /** 現在位置。order.length に達したら終了 */
  index: number;
  /** この周で外した単語 id */
  removed: string[];
  /** この周であやしい印を付けた単語 id */
  flagged: string[];
};

/** Fisher–Yates シャッフル（元の配列は変えない） */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** 新しい周を始める。リングに残っている単語（あやしいだけのモードでは印付きのみ）が対象 */
export function startLap(
  words: readonly Word[],
  options: {
    removedIds: ReadonlySet<string>;
    /** 指定したら、この id の単語だけで回す（あやしいだけで回す） */
    onlyIds?: ReadonlySet<string>;
    shuffle: boolean;
    random?: () => number;
  },
): LapState {
  const ids = words
    .map((w) => w.id)
    .filter((id) => !options.removedIds.has(id) && (!options.onlyIds || options.onlyIds.has(id)));
  return {
    order: options.shuffle ? shuffled(ids, options.random) : ids,
    index: 0,
    removed: [],
    flagged: [],
  };
}

/**
 * from 以降で、まだ出せる単語（データにあり、外されていない）の位置を返す。
 * 無ければ order.length（＝終了）。
 */
export function seekIndex(
  lap: LapState,
  from: number,
  isAvailable: (wordId: string) => boolean,
): number {
  let i = Math.max(0, from);
  while (i < lap.order.length && !isAvailable(lap.order[i]!)) i++;
  return Math.min(i, lap.order.length);
}

export function isFinished(lap: LapState): boolean {
  return lap.index >= lap.order.length;
}
