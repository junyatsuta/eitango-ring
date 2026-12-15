// localStorage に保存する ProgressStore（開発用・AWS なしで全機能を試せる）
import type { WordRef } from '../../types';
import {
  EMPTY_PROGRESS,
  applyRecordCheck,
  applyRemove,
  applyRestore,
  applySetFlag,
  type ProgressData,
} from './logic';
import type { Clock, FlaggedEntry, ProgressStore, RemovedEntry } from './ProgressStore';

export const LOCAL_PROGRESS_KEY = 'eitango-ring:progress:v1';

export class LocalProgressStore implements ProgressStore {
  private readonly clock: Clock;
  private readonly storage: Storage;

  constructor(options: { clock?: Clock; storage?: Storage } = {}) {
    this.clock = options.clock ?? (() => new Date());
    this.storage = options.storage ?? window.localStorage;
  }

  private read(): ProgressData {
    try {
      const raw = this.storage.getItem(LOCAL_PROGRESS_KEY);
      if (!raw) return EMPTY_PROGRESS;
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      return {
        removed: Array.isArray(parsed.removed) ? parsed.removed : [],
        flagged: Array.isArray(parsed.flagged) ? parsed.flagged : [],
      };
    } catch {
      return EMPTY_PROGRESS;
    }
  }

  private update(fn: (data: ProgressData) => ProgressData): void {
    this.storage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(fn(this.read())));
  }

  async listRemoved(): Promise<RemovedEntry[]> {
    return this.read().removed;
  }

  async remove(ref: WordRef): Promise<void> {
    this.update((d) => applyRemove(d, ref, this.clock()));
  }

  async restore(wordId: string): Promise<void> {
    this.update((d) => applyRestore(d, wordId));
  }

  async recordCheck(wordId: string, remembered: boolean): Promise<void> {
    this.update((d) => applyRecordCheck(d, wordId, remembered, this.clock()));
  }

  async listFlagged(): Promise<FlaggedEntry[]> {
    return this.read().flagged;
  }

  async setFlag(ref: WordRef, flagged: boolean): Promise<void> {
    this.update((d) => applySetFlag(d, ref, flagged, this.clock()));
  }

  /** 別のタブでの変更を受け取る */
  subscribe(cb: () => void): () => void {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_PROGRESS_KEY || e.key === null) cb();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }
}
