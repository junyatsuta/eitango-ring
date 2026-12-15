import type { WordRef } from '../../types';

/** 外した単語の記録 */
export type RemovedEntry = WordRef & {
  /** 外した日時（ISO 8601） */
  removedAt: string;
  /** 合格済みの抜き打ちチェック回数 */
  checkStage: 0 | 1 | 2 | 3;
  /** 次回チェック日時（ISO 8601）。null = 完全に覚えた */
  nextCheckAt: string | null;
};

/** 「あやしい」印の記録 */
export type FlaggedEntry = WordRef & { flaggedAt: string };

/**
 * 学習状態（外した単語・あやしい印）の保存先。
 * UI はこのインターフェースだけに依存する（localStorage 実装と Amplify 実装を差し替える）。
 */
export interface ProgressStore {
  /** 外した単語を全件取得する */
  listRemoved(): Promise<RemovedEntry[]>;
  /** 単語を外す（checkStage=0、次回チェックは7日後）。あやしい印も外す */
  remove(ref: WordRef): Promise<void>;
  /** 元のリングに戻す（記録を削除する） */
  restore(wordId: string): Promise<void>;
  /** 抜き打ちチェックの結果を記録する。remembered=false は restore と同じ */
  recordCheck(wordId: string, remembered: boolean): Promise<void>;
  /** あやしい印を全件取得する */
  listFlagged(): Promise<FlaggedEntry[]>;
  /** あやしい印を付ける・外す */
  setFlag(ref: WordRef, flagged: boolean): Promise<void>;
  /** 他の端末・タブでの変更を受け取る（任意）。戻り値は解除関数 */
  subscribe?(cb: () => void): () => void;
}

export type Clock = () => Date;
