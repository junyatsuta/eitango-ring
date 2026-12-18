// 学習状態をメモリに持ち、画面へ配る。外す・戻すは楽観的更新（先に画面へ反映し、失敗したら読み直す）。
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Direction, WordRef } from '../../types';
import { getReverse, setReverse } from '../session';
import {
  EMPTY_PROGRESS,
  applyRecordCheck,
  applyRemove,
  applyRestore,
  applySetFlag,
  forDirection,
  type ProgressData,
} from './logic';
import type { Clock, FlaggedEntry, ProgressStore, RemovedEntry } from './ProgressStore';

export type ProgressContextValue = {
  status: 'loading' | 'ready' | 'error';
  /**
   * いま選んでいる学習の方向（英→日 / 日→英）。端末ごとに保存する。
   * removed・flagged と各操作は、この方向の記録だけを扱う（方向ごとに別々に外す・印を付ける）。
   */
  direction: Direction;
  setDirection: (direction: Direction) => void;
  removed: RemovedEntry[];
  flagged: FlaggedEntry[];
  removedIds: ReadonlySet<string>;
  flaggedIds: ReadonlySet<string>;
  /** 保存に失敗したときのメッセージ */
  saveError: string | null;
  clearSaveError: () => void;
  remove: (ref: WordRef) => void;
  restore: (wordId: string) => void;
  recordCheck: (wordId: string, remembered: boolean) => void;
  setFlag: (ref: WordRef, flagged: boolean) => void;
  reload: () => void;
  /** 現在時刻（テストで日付を操作できるようにする） */
  now: Clock;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

const systemClock: Clock = () => new Date();

export function ProgressProvider({
  store,
  clock = systemClock,
  children,
}: {
  store: ProgressStore;
  clock?: Clock;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<ProgressContextValue['status']>('loading');
  const [data, setData] = useState<ProgressData>(EMPTY_PROGRESS);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [direction, setDirectionState] = useState<Direction>(() =>
    getReverse() ? 'ja-en' : 'en-ja',
  );

  // 保存は1件ずつ順番に行う（外す→すぐ取り消す、のような連続操作が逆順で届かないようにする）
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  const load = useCallback(async () => {
    try {
      const [removed, flagged] = await Promise.all([store.listRemoved(), store.listFlagged()]);
      // 保存待ちがある間に届いた内容は古いので捨てる（保存が終わったら読み直す）
      if (pending.current > 0) return;
      setData({ removed, flagged });
      setStatus('ready');
    } catch {
      setStatus((prev) => (prev === 'ready' ? prev : 'error'));
    }
  }, [store]);

  useEffect(() => {
    // load は非同期で、setState は取得後に呼ばれる（effect 内で同期的には呼ばない）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return store.subscribe?.(() => {
      // 保存待ちが無くなってから読み直す
      void queue.current.then(load);
    });
  }, [store, load]);

  const run = useCallback(
    (apply: (d: ProgressData) => ProgressData, save: () => Promise<void>) => {
      setData(apply);
      pending.current++;
      queue.current = queue.current.then(async () => {
        let failed = false;
        try {
          await save();
        } catch {
          failed = true;
        }
        pending.current--;
        if (failed) {
          setSaveError('保存に失敗しました。通信状態を確認して、もう一度お試しください。');
          void load();
        }
      });
    },
    [load],
  );

  const value = useMemo<ProgressContextValue>(() => {
    const view = forDirection(data, direction);
    return {
      status,
      direction,
      setDirection: (next) => {
        setReverse(next === 'ja-en');
        setDirectionState(next);
      },
      removed: view.removed,
      flagged: view.flagged,
      removedIds: new Set(view.removed.map((e) => e.wordId)),
      flaggedIds: new Set(view.flagged.map((e) => e.wordId)),
      saveError,
      clearSaveError: () => setSaveError(null),
      remove: (ref) =>
        run(
          (d) => applyRemove(d, ref, direction, clock()),
          () => store.remove(ref, direction),
        ),
      restore: (wordId) =>
        run(
          (d) => applyRestore(d, wordId, direction),
          () => store.restore(wordId, direction),
        ),
      recordCheck: (wordId, remembered) =>
        run(
          (d) => applyRecordCheck(d, wordId, direction, remembered, clock()),
          () => store.recordCheck(wordId, direction, remembered),
        ),
      setFlag: (ref, flagged) =>
        run(
          (d) => applySetFlag(d, ref, direction, flagged, clock()),
          () => store.setFlag(ref, direction, flagged),
        ),
      reload: () => {
        setStatus('loading');
        void load();
      },
      now: clock,
    };
  }, [status, direction, data, saveError, run, store, clock, load]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('ProgressProvider の中で使ってください');
  return value;
}
