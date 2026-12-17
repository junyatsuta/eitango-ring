import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { LocalProgressStore } from '../lib/progress/LocalProgressStore';
import { ProgressProvider } from '../lib/progress/ProgressContext';
import type { Clock } from '../lib/progress/ProgressStore';
import { ringPath } from '../lib/words';
import type { DataIndex, RingData, Word } from '../types';

export function makeWord(levelId: string, headword: string, meaning = `${headword}の意味`): Word {
  return {
    id: `${levelId}:${headword.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    headword,
    kind: 'word',
    ipa: `/${headword}/`,
    senses: [
      {
        pos: '名詞',
        meaning,
        example: `This is the ${headword} example.`,
        exampleJa: `${headword}の例文の訳。`,
      },
    ],
    note: null,
  };
}

export function makeRing(
  levelId: string,
  ring: number,
  headwords: string[],
  title: string | null = null,
): RingData {
  return { levelId, ring, title, words: headwords.map((h) => makeWord(levelId, h)) };
}

/** 既定のテストデータ: hs1（リング1: 3語、リング2: 2語）、univ（データなし）、genre（野菜: 2語） */
export const defaultRings: RingData[] = [
  makeRing('hs1', 1, ['apple', 'book', 'cat']),
  makeRing('hs1', 2, ['dog', 'egg']),
  makeRing('genre', 1, ['kale', 'leek'], '野菜'),
];

const groupDefs = [
  { id: 'school', name: '学校・受験', displayOrder: 1 },
  { id: 'conversation', name: '会話・ジャンル', displayOrder: 2 },
];

const levelDefs = [
  { id: 'hs1', name: '高校1年生レベル', order: 1, group: 'school' },
  { id: 'genre', name: 'ジャンル別英単語', order: 2, group: 'conversation' },
  { id: 'univ', name: '大学レベル', order: 3, group: 'school' },
];

export function makeIndex(rings: RingData[]): DataIndex {
  return {
    groups: groupDefs,
    levels: levelDefs.map((def) => {
      const own = rings
        .filter((r) => r.levelId === def.id)
        .map((r) => ({ ring: r.ring, title: r.title, count: r.words.length }));
      return {
        ...def,
        targetWords: 1000,
        description: '',
        totalWords: own.reduce((sum, r) => sum + r.count, 0),
        rings: own,
      };
    }),
  };
}

/** fetch を差し替えて、public/data の代わりにテストデータを返す */
export function installData(rings: RingData[] = defaultRings): void {
  const files = new Map<string, unknown>([['index.json', makeIndex(rings)]]);
  for (const ring of rings) files.set(ringPath(ring.levelId, ring.ring), ring);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input).replace(/^.*\/data\//, '');
      const body = files.get(path);
      return body === undefined
        ? new Response('not found', { status: 404 })
        : new Response(JSON.stringify(body), { status: 200 });
    }),
  );
}

// eslint-disable-next-line react-refresh/only-export-components
function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

/** 日付を操作できる時計 */
export function makeClock(start = '2026-01-01T09:00:00.000Z') {
  let now = new Date(start);
  const clock: Clock = () => new Date(now);
  return {
    clock,
    /** 日数を進める */
    advanceDays(days: number) {
      now = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    },
  };
}

/** アプリ全体を指定のパスで表示する（学習状態は localStorage） */
export function renderApp(
  path: string,
  options: { clock?: Clock; user?: ReturnType<typeof userEvent.setup> } = {},
) {
  const store = new LocalProgressStore({ clock: options.clock });
  const user = options.user ?? userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={[path]} useTransitions={false}>
      <ProgressProvider store={store} clock={options.clock}>
        <App />
      </ProgressProvider>
      <LocationProbe />
    </MemoryRouter>,
  );
  return { ...view, store, user };
}
