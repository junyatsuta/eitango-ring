import { describe, expect, it } from 'vitest';
import { AmplifyProgressStore, type AmplifyModels, type ModelApi } from './AmplifyProgressStore';

/** メモリ上の簡易モデル（Amplify の list / create / update / delete の代わり） */
function fakeApi<T extends { id: string }>(): ModelApi<T> & { rows: T[] } {
  let seq = 0;
  const rows: T[] = [];
  return {
    rows,
    async list(args) {
      const eq = (args?.filter?.wordId as { eq?: string } | undefined)?.eq;
      return {
        data: rows.filter((r) => eq === undefined || (r as { wordId?: string }).wordId === eq),
      };
    },
    async create(input) {
      rows.push({ ...(input as object), id: `id${++seq}` } as T);
      return { data: null };
    },
    async update(input) {
      const i = rows.findIndex((r) => r.id === input.id);
      rows[i] = { ...rows[i], ...input } as T;
      return { data: null };
    },
    async delete(input) {
      const i = rows.findIndex((r) => r.id === input.id);
      rows.splice(i, 1);
      return { data: null };
    },
  };
}

function setup(now = '2026-01-01T00:00:00.000Z') {
  const removed = fakeApi<AmplifyModels['RemovedWord'] extends ModelApi<infer R> ? R : never>();
  const flagged = fakeApi<AmplifyModels['FlaggedWord'] extends ModelApi<infer R> ? R : never>();
  const store = new AmplifyProgressStore(
    { RemovedWord: removed, FlaggedWord: flagged },
    { clock: () => new Date(now) },
  );
  return { store, removed, flagged };
}

const ref = { wordId: 'hs1:go', levelId: 'hs1', ring: 1 };

describe('AmplifyProgressStore', () => {
  it('外すと7日後にチェックが予定され、id は返さない', async () => {
    const { store } = setup();
    await store.remove(ref, 'en-ja');
    expect(await store.listRemoved()).toEqual([
      {
        ...ref,
        direction: 'en-ja',
        removedAt: '2026-01-01T00:00:00.000Z',
        checkStage: 0,
        nextCheckAt: '2026-01-08T00:00:00.000Z',
      },
    ]);
  });

  it('同じ語を二重に外しても1件だけ・あやしい印は外れる', async () => {
    const { store, removed } = setup();
    await store.setFlag(ref, 'en-ja', true);
    await store.remove(ref, 'en-ja');
    await store.remove(ref, 'en-ja');
    expect(removed.rows).toHaveLength(1);
    expect(await store.listFlagged()).toEqual([]);
  });

  it('戻すと記録が消える', async () => {
    const { store } = setup();
    await store.remove(ref, 'en-ja');
    await store.restore(ref.wordId, 'en-ja');
    expect(await store.listRemoved()).toEqual([]);
  });

  it('チェックに合格すると段階が進み、忘れていたら戻る', async () => {
    const { store } = setup();
    await store.remove(ref, 'en-ja');
    await store.recordCheck(ref.wordId, 'en-ja', true);
    expect((await store.listRemoved())[0]).toMatchObject({ checkStage: 1 });
    await store.recordCheck(ref.wordId, 'en-ja', false);
    expect(await store.listRemoved()).toEqual([]);
  });

  it('あやしい印は重複せず、外せる', async () => {
    const { store } = setup();
    await store.setFlag(ref, 'en-ja', true);
    await store.setFlag(ref, 'en-ja', true);
    expect(await store.listFlagged()).toHaveLength(1);
    await store.setFlag(ref, 'en-ja', false);
    expect(await store.listFlagged()).toEqual([]);
  });

  it('API が errors を返したら例外にする', async () => {
    const { store, removed } = setup();
    removed.create = async () => ({ data: null, errors: [{ message: '拒否されました' }] });
    await expect(store.remove(ref, 'en-ja')).rejects.toThrow('拒否されました');
  });

  it('方向ごとに別々に記録し、direction の無い古い行は英→日として扱う', async () => {
    const { store, removed } = setup();
    // 日→英モード追加前の行（direction なし）
    removed.rows.push({
      ...ref,
      id: 'old',
      removedAt: '2025-12-01T00:00:00.000Z',
      checkStage: 1,
      nextCheckAt: null,
    });
    expect((await store.listRemoved())[0]?.direction).toBe('en-ja');
    await store.remove(ref, 'ja-en');
    expect(removed.rows).toHaveLength(2);
    expect(removed.rows.find((r) => r.id === 'old')).toBeDefined();
    await store.restore(ref.wordId, 'en-ja');
    expect((await store.listRemoved()).map((e) => e.direction)).toEqual(['ja-en']);
  });
});
