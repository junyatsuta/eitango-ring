// 端末ごとのローカル状態（シャッフル設定・周の途中位置・シャッフル後の順番）。SPEC 4。
import type { Direction } from '../types';
import type { LapMode, LapState } from './lap';

const SHUFFLE_KEY = 'eitango-ring:shuffle';
const REVERSE_KEY = 'eitango-ring:reverse';
const LAP_PREFIX = 'eitango-ring:lap:';

// 周の途中位置は方向ごとに別々。英→日は従来どおりのキー（保存済みの途中位置を引き継ぐ）
function lapKey(levelId: string, ring: number, mode: LapMode, direction: Direction): string {
  const base = `${LAP_PREFIX}${levelId}:${ring}:${mode}`;
  return direction === 'ja-en' ? `${base}:ja-en` : base;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // 保存できなくても学習は続けられる（プライベートブラウズ等）
  }
}

export function getShuffle(): boolean {
  return safeGet(SHUFFLE_KEY) === '1';
}

export function setShuffle(on: boolean): void {
  safeSet(SHUFFLE_KEY, on ? '1' : '0');
}

/** 日→英モード（意味を見て英単語を思い出す）。画面では ProgressContext の direction として使う */
export function getReverse(): boolean {
  return safeGet(REVERSE_KEY) === '1';
}

export function setReverse(on: boolean): void {
  safeSet(REVERSE_KEY, on ? '1' : '0');
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

export function loadLap(
  levelId: string,
  ring: number,
  mode: LapMode,
  direction: Direction = 'en-ja',
): LapState | null {
  const raw = safeGet(lapKey(levelId, ring, mode, direction));
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<LapState>;
    if (
      !isStringArray(v.order) ||
      typeof v.index !== 'number' ||
      !Number.isInteger(v.index) ||
      v.index < 0
    ) {
      return null;
    }
    return {
      order: v.order,
      index: v.index,
      removed: isStringArray(v.removed) ? v.removed : [],
      flagged: isStringArray(v.flagged) ? v.flagged : [],
    };
  } catch {
    return null;
  }
}

export function saveLap(
  levelId: string,
  ring: number,
  mode: LapMode,
  lap: LapState,
  direction: Direction = 'en-ja',
): void {
  safeSet(lapKey(levelId, ring, mode, direction), JSON.stringify(lap));
}

export function clearLap(
  levelId: string,
  ring: number,
  mode: LapMode,
  direction: Direction = 'en-ja',
): void {
  safeSet(lapKey(levelId, ring, mode, direction), null);
}
