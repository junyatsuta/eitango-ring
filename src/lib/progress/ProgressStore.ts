import type { Direction, WordRef } from '../../types';

/** 外した単語の記録 */
export type RemovedEntry = WordRef & {
  /** どちらの方向で外したか（方向ごとに別々に記録する） */
  direction: Direction;
  /** 外した日時（ISO 8601） */
  removedAt: string;
  /** 合格済みの抜き打ちチェック回数 */
  checkStage: 0 | 1 | 2 | 3;
  /** 次回チェック日時（ISO 8601）。null = 完全に覚えた */
  nextCheckAt: string | null;
};

/** 「あやしい」印の記録 */
export type FlaggedEntry = WordRef & { direction: Direction; flaggedAt: string };

/** 方向を持たない古い記録（日→英モード追加前）は英→日として扱う */
export function normalizeDirection(value: unknown): Direction {
  return value === 'ja-en' ? 'ja-en' : 'en-ja';
}

/**
 * 学習状態（外した単語・あやしい印）の保存先。
 * UI はこのインターフェースだけに依存する（localStorage 実装と Amplify 実装を差し替える）。
 */
export interface ProgressStore {
  /** 外した単語を全件（両方向）取得する */
  listRemoved(): Promise<RemovedEntry[]>;
  /** 単語を外す（checkStage=0、次回チェックは7日後）。同じ方向のあやしい印も外す */
  remove(ref: WordRef, direction: Direction): Promise<void>;
  /** 元のリングに戻す（記録を削除する） */
  restore(wordId: string, direction: Direction): Promise<void>;
  /** 抜き打ちチェックの結果を記録する。remembered=false は restore と同じ */
  recordCheck(wordId: string, direction: Direction, remembered: boolean): Promise<void>;
  /** あやしい印を全件（両方向）取得する */
  listFlagged(): Promise<FlaggedEntry[]>;
  /** あやしい印を付ける・外す */
  setFlag(ref: WordRef, direction: Direction, flagged: boolean): Promise<void>;
  /** 他の端末・タブでの変更を受け取る（任意）。戻り値は解除関数 */
  subscribe?(cb: () => void): () => void;
}

export type Clock = () => Date;
