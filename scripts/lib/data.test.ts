// @vitest-environment node
import { mkdtempSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RingData, Word } from '../../src/types';
import {
  buildIndex,
  findHeadword,
  isCloseMeaning,
  loadSource,
  meaningTerms,
  slugify,
  validateData,
  writeOutput,
  type RawSource,
} from './data';

const levels = {
  groups: [
    { id: 'school', name: '学校・受験', displayOrder: 1 },
    { id: 'conversation', name: '会話・ジャンル', displayOrder: 2 },
    { id: 'toeic', name: 'TOEIC', displayOrder: 3 },
  ],
  levels: [
    {
      id: 'hs1',
      name: '高校1年生レベル',
      order: 1,
      group: 'school',
      targetWords: 1000,
      description: '',
    },
    {
      id: 'genre',
      name: 'ジャンル別英単語',
      order: 2,
      group: 'conversation',
      targetWords: 1500,
      description: '',
    },
    {
      id: 'toeic600',
      name: 'TOEIC600点レベル',
      order: 3,
      group: 'toeic',
      targetWords: 800,
      description: '',
    },
  ],
  genres: ['野菜', '果物・ナッツ'],
};

function word(levelId: string, headword: string, meanings: string[] = ['意味'], id?: string): Word {
  return {
    id: id ?? `${levelId}:${slugify(headword)}`,
    headword,
    kind: /\s/.test(headword) ? 'phrase' : 'word',
    ipa: null,
    senses: meanings.map((meaning) => ({
      pos: '名詞',
      meaning,
      example: `This is ${headword}.`,
      exampleJa: '例文の訳。',
    })),
    note: null,
  };
}

function ring(levelId: string, no: number, words: Word[], title: string | null = null) {
  const data: RingData = { levelId, ring: no, title, words };
  return { file: `data/words/${levelId}/ring-${String(no).padStart(3, '0')}.json`, json: data };
}

function source(...rings: RawSource['rings']): RawSource {
  return { levels, rings };
}

function many(levelId: string, n: number, prefix: string): Word[] {
  return Array.from({ length: n }, (_, i) => word(levelId, `${prefix}${i}`));
}

describe('slugify', () => {
  it('小文字化し、英数字以外を - にする', () => {
    expect(slugify('take care of')).toBe('take-care-of');
    expect(slugify("lose one's temper")).toBe('lose-one-s-temper');
    expect(slugify('  Well-known! ')).toBe('well-known');
  });
});

describe('isCloseMeaning', () => {
  it('同じ語句を含む意味は近いと判定する', () => {
    expect(isCloseMeaning('〜を決める、決心する', '決心する')).toBe(true);
    expect(isCloseMeaning('元気な、大丈夫な', '（体調が）元気な')).toBe(true);
    expect(isCloseMeaning('〜の世話をする', '世話をする')).toBe(true);
  });
  it('別の意味は近いと判定しない', () => {
    expect(isCloseMeaning('元気な、大丈夫な', '罰金')).toBe(false);
    expect(isCloseMeaning('晴れた、天気のよい', '罰金を科す')).toBe(false);
    expect(isCloseMeaning('本', '〜を予約する')).toBe(false);
  });
  it('意味を語句に分ける', () => {
    expect(meaningTerms('〜を決める、決心する')).toEqual(['決める', '決心する']);
  });
});

describe('validateData', () => {
  it('正しいデータはエラーも警告もない', () => {
    const r = validateData(
      source(
        ring('hs1', 1, [word('hs1', 'fine', ['元気な', '晴れた']), word('hs1', 'take care of')]),
        ring('toeic600', 1, [word('toeic600', 'fine', ['罰金', '罰金を科す'])]),
        ring('genre', 1, [word('genre', 'eggplant')], '野菜'),
      ),
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.rings).toHaveLength(3);
  });

  it('スキーマ違反を検出する（語義4つ・余分なキー・空文字）', () => {
    const tooMany = word('hs1', 'run', ['a', 'b', 'c', 'd']);
    const extra = { ...word('hs1', 'walk'), extra: 1 };
    const empty = { ...word('hs1', 'jump'), headword: ' ' };
    for (const bad of [tooMany, extra, empty]) {
      const r = validateData(source(ring('hs1', 1, [bad as Word])));
      expect(r.errors.length).toBeGreaterThan(0);
    }
  });

  it('101語のリングはエラー', () => {
    const r = validateData(source(ring('hs1', 1, many('hs1', 101, 'w'))));
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it('id の形式と一意性を検証する', () => {
    const wrong = validateData(
      source(ring('hs1', 1, [word('hs1', 'apple', ['りんご'], 'hs1:ringo')])),
    );
    expect(wrong.errors[0]?.message).toContain('id が見出し語と合いません');

    const otherLevel = validateData(
      source(ring('hs1', 1, [word('hs1', 'apple', ['りんご'], 'hs2:apple')])),
    );
    expect(otherLevel.errors.length).toBeGreaterThan(0);

    const dupId = validateData(
      source(ring('hs1', 1, [word('hs1', 'apple'), word('hs1', 'Apple!', ['別'], 'hs1:apple')])),
    );
    expect(dupId.errors.some((e) => e.message.includes('id が重複'))).toBe(true);
  });

  it('slug が衝突したときの -2 は許可する', () => {
    const r = validateData(
      source(ring('hs1', 1, [word('hs1', 'a.m.'), word('hs1', 'am', ['である'], 'hs1:am')])),
    );
    expect(r.errors).toEqual([]);
    const r2 = validateData(
      source(ring('hs1', 1, [word('hs1', 'A B'), word('hs1', 'a-b', ['別'], 'hs1:a-b-2')])),
    );
    expect(r2.errors).toEqual([]);
  });

  it('ファイル名・フォルダ名と中身の不一致を検出する', () => {
    const r = validateData({
      levels,
      rings: [
        { file: 'data/words/hs1/ring-002.json', json: ring('hs1', 1, [word('hs1', 'a1')]).json },
        {
          file: 'data/words/toeic600/ring-001.json',
          json: ring('hs1', 1, [word('hs1', 'a2')]).json,
        },
        { file: 'data/words/xx/ring-001.json', json: ring('xx', 1, [word('xx', 'a3')]).json },
      ],
    });
    expect(r.errors.map((e) => e.message).join('\n')).toMatch(/ファイル名と ring/);
    expect(r.errors.map((e) => e.message).join('\n')).toMatch(/フォルダ名と levelId/);
    expect(r.errors.map((e) => e.message).join('\n')).toMatch(/levels.json に無い levelId/);
  });

  it('ジャンル別は title が必須で、一覧にあるジャンル名でなければならない', () => {
    expect(validateData(source(ring('genre', 1, [word('genre', 'kale')]))).errors).toHaveLength(1);
    expect(
      validateData(source(ring('genre', 1, [word('genre', 'kale')], '宇宙'))).errors,
    ).toHaveLength(1);
    expect(validateData(source(ring('hs1', 1, [word('hs1', 'kale')], '野菜'))).errors).toHaveLength(
      1,
    );
  });

  it('最後以外のリングが100語でなければ警告する', () => {
    const r = validateData(
      source(ring('hs1', 1, many('hs1', 99, 'a')), ring('hs1', 2, many('hs1', 5, 'b'))),
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toHaveLength(1);
    const ok = validateData(
      source(ring('hs1', 1, many('hs1', 100, 'a')), ring('hs1', 2, many('hs1', 5, 'b'))),
    );
    expect(ok.warnings).toEqual([]);
  });

  it('同じレベル内の同じ見出し語はエラー（大文字小文字は無視）', () => {
    const r = validateData(
      source(
        ring('hs1', 1, [word('hs1', 'fine', ['元気な'])]),
        ring('hs1', 2, [word('hs1', 'Fine', ['罰金'], 'hs1:fine-2')]),
      ),
    );
    expect(r.errors.some((e) => e.message.includes('同じレベルに見出し語'))).toBe(true);
  });

  it('レベル間で同じ見出し語・近い語義は警告（後ろのレベル側）', () => {
    const r = validateData(
      source(
        ring('hs1', 1, [word('hs1', 'fine', ['元気な、大丈夫な', '晴れた'])]),
        ring('toeic600', 1, [word('toeic600', 'fine', ['罰金', '元気な'])]),
      ),
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]?.file).toBe('data/words/toeic600/ring-001.json');
    expect(r.warnings[0]?.message).toContain('元気な');
  });

  it('levels.json が壊れていればエラー', () => {
    const r = validateData({ levels: { groups: [], levels: [] }, rings: [] });
    expect(r.errors.length).toBeGreaterThan(0);
  });
});

describe('findHeadword', () => {
  const data = validateData(
    source(
      ring('toeic600', 1, [word('toeic600', 'fine', ['罰金'])]),
      ring('hs1', 1, [word('hs1', 'fine', ['元気な']), word('hs1', 'take care of')]),
    ),
  );
  it('全レベルから order 順に見つける（大文字小文字・空白は無視）', () => {
    const hits = findHeadword(data, ' FINE ');
    expect(hits.map((h) => h.level.id)).toEqual(['hs1', 'toeic600']);
    expect(findHeadword(data, 'take  care of')).toHaveLength(1);
    expect(findHeadword(data, 'care')).toHaveLength(0);
  });
  it('partial なら部分一致', () => {
    expect(findHeadword(data, 'care', true)).toHaveLength(1);
  });
});

describe('buildIndex / writeOutput', () => {
  const data = validateData(
    source(
      ring('hs1', 2, [word('hs1', 'c1')]),
      ring('hs1', 1, many('hs1', 100, 'a')),
      ring('genre', 1, [word('genre', 'kale'), word('genre', 'leek')], '野菜'),
    ),
  );

  it('全レベルの語数とリング一覧を作る（データの無いレベルも含む）', () => {
    const index = buildIndex(data);
    expect(index.levels.map((l) => l.id)).toEqual(['hs1', 'genre', 'toeic600']);
    expect(index.levels[0]).toMatchObject({
      totalWords: 101,
      rings: [
        { ring: 1, title: null, count: 100 },
        { ring: 2, title: null, count: 1 },
      ],
    });
    expect(index.levels[2]).toMatchObject({ totalWords: 0, rings: [] });
    expect(index.levels[1]?.rings[0]).toEqual({ ring: 1, title: '野菜', count: 2 });
  });

  it('index.json と各リングの JSON を出力し、読み込み直せる', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'eitango-'));
    const out = path.join(root, 'public/data');
    mkdirSync(path.join(out, 'old-level'), { recursive: true });
    writeFileSync(path.join(out, 'stale.json'), '{}');
    writeFileSync(path.join(out, 'old-level/ring-001.json'), '{}');
    writeOutput(data, out);
    // 不要になったファイル・フォルダだけが消える
    expect(existsSync(path.join(out, 'stale.json'))).toBe(false);
    expect(existsSync(path.join(out, 'old-level'))).toBe(false);
    writeOutput(data, out); // 2回目（上書き）も同じ結果になる
    const index = JSON.parse(readFileSync(path.join(out, 'index.json'), 'utf-8'));
    expect(index.levels).toHaveLength(3);
    const ringJson = JSON.parse(readFileSync(path.join(out, 'genre/ring-001.json'), 'utf-8'));
    expect(ringJson.words).toHaveLength(2);
  });
});

describe('リポジトリの実データ', () => {
  it('data/ がエラーなく検証を通る', () => {
    const r = validateData(loadSource(process.cwd()));
    expect(r.errors).toEqual([]);
    expect(r.levels).toHaveLength(20);
    expect(r.genres).toHaveLength(32);
  });
});

describe('levels.json の group と order の検証', () => {
  const run = (patch: (l: typeof levels) => unknown) =>
    validateData({ levels: patch(structuredClone(levels)), rings: [] }).errors.map(
      (e) => e.message,
    );

  it('正しい定義はエラーなし', () => expect(run((l) => l)).toEqual([]));

  it('定義されていない group はエラー', () => {
    const e = run((l) => {
      l.levels[0]!.group = 'nope';
      return l;
    });
    expect(e.join()).toContain('group "nope" が groups に定義されていません');
  });

  it('group が無いレベルはエラー（スキーマ）', () => {
    const e = run((l) => {
      delete (l.levels[0] as { group?: string }).group;
      return l;
    });
    expect(e.length).toBeGreaterThan(0);
  });

  it('order の欠番・範囲外・重複を検出する', () => {
    const gap = run((l) => {
      l.levels[2]!.order = 5;
      return l;
    });
    expect(gap.join()).toContain('欠番');
    expect(gap.join()).toContain('範囲外');
    const dup = run((l) => {
      l.levels[1]!.order = 1;
      return l;
    });
    expect(dup.join()).toContain('order が重複');
  });

  it('グループ id・displayOrder の重複を検出する', () => {
    const e = run((l) => {
      l.groups[1]!.id = 'school';
      l.groups[2]!.displayOrder = 1;
      return l;
    });
    expect(e.join()).toContain('グループ id が重複');
    expect(e.join()).toContain('displayOrder が重複');
  });

  it('index.json にグループが入り、レベルは order 順', () => {
    const r = validateData({ levels, rings: [] });
    const idx = buildIndex(r);
    expect(idx.groups.map((g) => g.id)).toEqual(['school', 'conversation', 'toeic']);
    expect(idx.levels.map((x) => x.id)).toEqual(['hs1', 'genre', 'toeic600']);
  });
});
