import type { RemovedEntry } from './ProgressStore';
import {
  CHECK_INTERVAL_DAYS,
  MAX_CHECK_BATCH,
  advanceCheck,
  dueEntries,
  firstCheckAt,
} from './schedule';

const t0 = new Date('2026-01-01T00:00:00.000Z');
const day = (n: number) => new Date(t0.getTime() + n * 86400000);

describe('抜き打ちチェックのスケジュール', () => {
  it('間隔は 7日 / 30日 / 90日、1回の最大は20語', () => {
    expect(CHECK_INTERVAL_DAYS).toEqual([7, 30, 90]);
    expect(MAX_CHECK_BATCH).toBe(20);
  });

  it('外してから7日後が1回目', () => {
    expect(firstCheckAt(t0)).toBe(day(7).toISOString());
  });

  it('覚えていたら、その30日後 → その90日後 → 完全に覚えた', () => {
    expect(advanceCheck(0, day(8))).toEqual({ checkStage: 1, nextCheckAt: day(38).toISOString() });
    expect(advanceCheck(1, day(40))).toEqual({
      checkStage: 2,
      nextCheckAt: day(130).toISOString(),
    });
    expect(advanceCheck(2, day(131))).toEqual({ checkStage: 3, nextCheckAt: null });
    expect(advanceCheck(3, day(200))).toEqual({ checkStage: 3, nextCheckAt: null });
  });

  it('期限が来た単語だけを、期限の古い順に返す', () => {
    const entry = (wordId: string, next: Date | null): RemovedEntry => ({
      wordId,
      direction: 'en-ja',
      levelId: 'hs1',
      ring: 1,
      removedAt: t0.toISOString(),
      checkStage: 0,
      nextCheckAt: next ? next.toISOString() : null,
    });
    const list = [entry('a', day(7)), entry('b', day(3)), entry('c', day(8)), entry('d', null)];
    expect(dueEntries(list, day(7)).map((e) => e.wordId)).toEqual(['b', 'a']);
    expect(dueEntries(list, day(2))).toEqual([]);
  });
});
