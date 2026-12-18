// localStorage に保存する ProgressStore（開発用・AWS なしで全機能を試せる）
import type { Direction, WordRef } from '../../types';
import {
  EMPTY_PROGRESS,
  applyRecordCheck,
  applyRemove,
  applyRestore,
  applySetFlag,
  type ProgressData,
} from './logic';
import {
  normalizeDirection,
  type Clock,
  type FlaggedEntry,
  type ProgressStore,
  type RemovedEntry,
} from './ProgressStore';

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
      // 方向を持たない古い記録は英→日として読む
      return {
        removed: Array.isArray(parsed.removed)
          ? parsed.removed.map((e) => ({ ...e, direction: normalizeDirection(e.direction) }))
          : [],
        flagged: Array.isArray(parsed.flagged)
          ? parsed.flagged.map((e) => ({ ...e, direction: normalizeDirection(e.direction) }))
          : [],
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

  async remove(ref: WordRef, direction: Direction): Promise<void> {
    this.update((d) => applyRemove(d, ref, direction, this.clock()));
  }

  async restore(wordId: string, direction: Direction): Promise<void> {
    this.update((d) => applyRestore(d, wordId, direction));
  }

  async recordCheck(wordId: string, direction: Direction, remembered: boolean): Promise<void> {
    this.update((d) => applyRecordCheck(d, wordId, direction, remembered, this.clock()));
  }

  async listFlagged(): Promise<FlaggedEntry[]> {
    return this.read().flagged;
  }

  async setFlag(ref: WordRef, direction: Direction, flagged: boolean): Promise<void> {
    this.update((d) => applySetFlag(d, ref, direction, flagged, this.clock()));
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
