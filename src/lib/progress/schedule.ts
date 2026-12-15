// 抜き打ちチェックのスケジュール（SPEC 3.3.2）
import type { RemovedEntry } from './ProgressStore';

/** チェック間隔（日）: 外してから7日後 → その30日後 → その90日後 */
export const CHECK_INTERVAL_DAYS = [7, 30, 90] as const;
/** 1回の抜き打ちチェックで出題する最大語数 */
export const MAX_CHECK_BATCH = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** 外した直後の次回チェック日時 */
export function firstCheckAt(removedAt: Date): string {
  return addDays(removedAt, CHECK_INTERVAL_DAYS[0]).toISOString();
}

/** 「覚えてた」ときの次の段階と次回チェック日時 */
export function advanceCheck(
  stage: RemovedEntry['checkStage'],
  checkedAt: Date,
): Pick<RemovedEntry, 'checkStage' | 'nextCheckAt'> {
  const next = Math.min(stage + 1, CHECK_INTERVAL_DAYS.length) as RemovedEntry['checkStage'];
  const intervals: readonly number[] = CHECK_INTERVAL_DAYS;
  const interval = intervals[next];
  return {
    checkStage: next,
    nextCheckAt: interval === undefined ? null : addDays(checkedAt, interval).toISOString(),
  };
}

/** 期限が来ている単語（期限の古い順） */
export function dueEntries(removed: readonly RemovedEntry[], now: Date): RemovedEntry[] {
  const t = now.getTime();
  return removed
    .filter((e) => e.nextCheckAt !== null && new Date(e.nextCheckAt).getTime() <= t)
    .sort((a, b) => (a.nextCheckAt ?? '').localeCompare(b.nextCheckAt ?? ''));
}
