import { makeWord } from '../test/helpers';
import { isFinished, seekIndex, shuffled, startLap } from './lap';
import { clearLap, getShuffle, loadLap, saveLap, setShuffle } from './session';

const words = ['a', 'b', 'c', 'd', 'e'].map((h) => makeWord('hs1', h));
const ids = words.map((w) => w.id);

/** 再現できる乱数 */
function seeded(seed = 1): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('周の管理', () => {
  it('シャッフル OFF ならデータの並び順で、外した単語は含まない', () => {
    const lap = startLap(words, { removedIds: new Set([ids[1]!]), shuffle: false });
    expect(lap.order).toEqual([ids[0], ids[2], ids[3], ids[4]]);
    expect(lap.index).toBe(0);
  });

  it('あやしいだけで回すときは、印付きの残っている単語だけ', () => {
    const lap = startLap(words, {
      removedIds: new Set([ids[0]!]),
      onlyIds: new Set([ids[0]!, ids[2]!, ids[4]!]),
      shuffle: false,
    });
    expect(lap.order).toEqual([ids[2], ids[4]]);
  });

  it('シャッフル ON なら並べ替える（同じ単語を過不足なく含む）', () => {
    const lap = startLap(words, { removedIds: new Set(), shuffle: true, random: seeded(42) });
    expect(lap.order).not.toEqual(ids);
    expect([...lap.order].sort()).toEqual([...ids].sort());
  });

  it('shuffled は元の配列を変えない', () => {
    const src = [1, 2, 3, 4, 5, 6];
    const out = shuffled(src, seeded(7));
    expect(src).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(src);
  });

  it('seekIndex は出せない単語を飛ばし、最後まで行ったら終了位置を返す（循環しない）', () => {
    const lap = startLap(words, { removedIds: new Set(), shuffle: false });
    const gone = new Set([ids[1]!, ids[2]!]);
    const ok = (id: string) => !gone.has(id);
    expect(seekIndex(lap, 1, ok)).toBe(3);
    expect(seekIndex(lap, 5, ok)).toBe(5);
    expect(seekIndex(lap, 4, () => false)).toBe(5);
    expect(isFinished({ ...lap, index: 5 })).toBe(true);
    expect(isFinished({ ...lap, index: 4 })).toBe(false);
  });
});

describe('端末ごとのローカル状態', () => {
  it('シャッフル設定を保存する（既定は OFF）', () => {
    expect(getShuffle()).toBe(false);
    setShuffle(true);
    expect(getShuffle()).toBe(true);
    setShuffle(false);
    expect(getShuffle()).toBe(false);
  });

  it('周の途中位置と順番を、リング・モードごとに保存する', () => {
    const lap = { order: ['x', 'y', 'z'], index: 2, removed: ['x'], flagged: [] };
    saveLap('hs1', 1, 'all', lap);
    expect(loadLap('hs1', 1, 'all')).toEqual(lap);
    expect(loadLap('hs1', 1, 'flagged')).toBeNull();
    expect(loadLap('hs1', 2, 'all')).toBeNull();
    clearLap('hs1', 1, 'all');
    expect(loadLap('hs1', 1, 'all')).toBeNull();
  });

  it('壊れた保存内容は無視する', () => {
    localStorage.setItem('eitango-ring:lap:hs1:1:all', '{"order":"x","index":-1}');
    expect(loadLap('hs1', 1, 'all')).toBeNull();
    localStorage.setItem('eitango-ring:lap:hs1:1:all', 'not json');
    expect(loadLap('hs1', 1, 'all')).toBeNull();
  });
});
