import { makeClock } from '../../test/helpers';
import { LOCAL_PROGRESS_KEY, LocalProgressStore } from './LocalProgressStore';
import { dueEntries } from './schedule';

const ref = { wordId: 'hs1:apple', levelId: 'hs1', ring: 1 };

describe('LocalProgressStore', () => {
  it('外すと checkStage=0・7日後チェックで記録され、戻すと消える', async () => {
    const { clock } = makeClock('2026-01-01T00:00:00.000Z');
    const store = new LocalProgressStore({ clock });
    await store.remove(ref);
    expect(await store.listRemoved()).toEqual([
      {
        ...ref,
        removedAt: '2026-01-01T00:00:00.000Z',
        checkStage: 0,
        nextCheckAt: '2026-01-08T00:00:00.000Z',
      },
    ]);
    await store.restore(ref.wordId);
    expect(await store.listRemoved()).toEqual([]);
  });

  it('同じ単語を二重に持たない', async () => {
    const store = new LocalProgressStore();
    await store.remove(ref);
    await store.remove(ref);
    await store.setFlag({ ...ref, wordId: 'hs1:book' }, true);
    await store.setFlag({ ...ref, wordId: 'hs1:book' }, true);
    expect(await store.listRemoved()).toHaveLength(1);
    expect(await store.listFlagged()).toHaveLength(1);
  });

  it('外すと、あやしい印も外れる', async () => {
    const store = new LocalProgressStore();
    await store.setFlag(ref, true);
    expect((await store.listFlagged()).map((e) => e.wordId)).toEqual([ref.wordId]);
    await store.remove(ref);
    expect(await store.listFlagged()).toEqual([]);
    await store.setFlag(ref, true);
    await store.setFlag(ref, false);
    expect(await store.listFlagged()).toEqual([]);
  });

  it('日付を進めると 7日 → 30日 → 90日 の順にチェックが来て、3回覚えていたら出題されなくなる', async () => {
    const time = makeClock('2026-01-01T00:00:00.000Z');
    const store = new LocalProgressStore({ clock: time.clock });
    const due = async () => dueEntries(await store.listRemoved(), time.clock()).length;
    await store.remove(ref);

    time.advanceDays(6);
    expect(await due()).toBe(0);
    time.advanceDays(1); // 7日後
    expect(await due()).toBe(1);
    await store.recordCheck(ref.wordId, true);
    expect((await store.listRemoved())[0]).toMatchObject({ checkStage: 1 });

    time.advanceDays(29);
    expect(await due()).toBe(0);
    time.advanceDays(1); // 1回目の30日後
    expect(await due()).toBe(1);
    await store.recordCheck(ref.wordId, true);
    expect((await store.listRemoved())[0]).toMatchObject({ checkStage: 2 });

    time.advanceDays(89);
    expect(await due()).toBe(0);
    time.advanceDays(1); // 2回目の90日後
    expect(await due()).toBe(1);
    await store.recordCheck(ref.wordId, true);
    expect((await store.listRemoved())[0]).toMatchObject({ checkStage: 3, nextCheckAt: null });

    time.advanceDays(1000);
    expect(await due()).toBe(0);
  });

  it('忘れていたらリングに戻り、外し直すと段階は最初から', async () => {
    const time = makeClock();
    const store = new LocalProgressStore({ clock: time.clock });
    await store.remove(ref);
    time.advanceDays(7);
    await store.recordCheck(ref.wordId, true);
    time.advanceDays(30);
    await store.recordCheck(ref.wordId, false);
    expect(await store.listRemoved()).toEqual([]);
    await store.remove(ref);
    expect((await store.listRemoved())[0]).toMatchObject({ checkStage: 0 });
  });

  it('保存内容が壊れていても空として扱う', async () => {
    localStorage.setItem(LOCAL_PROGRESS_KEY, '{broken');
    const store = new LocalProgressStore();
    expect(await store.listRemoved()).toEqual([]);
    expect(await store.listFlagged()).toEqual([]);
  });
});
