import { act, screen, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { LOCAL_PROGRESS_KEY } from '../lib/progress/LocalProgressStore';
import { loadLap, saveLap, setReverse, setShuffle } from '../lib/session';
import { installData, makeRing, renderApp } from '../test/helpers';
import { UNDO_MS } from './Study';

const RING1 = '/levels/hs1/rings/1';

const headword = () => screen.getByTestId('headword').textContent;
const primary = () => screen.getByTestId('primary');
const location = () => screen.getByTestId('location').textContent;
const savedProgress = () => JSON.parse(localStorage.getItem(LOCAL_PROGRESS_KEY) ?? '{}');

async function openRing(path = RING1) {
  const view = renderApp(path);
  await screen.findByTestId('primary');
  return view;
}

beforeEach(() => installData());

describe('学習画面: 答え ⇔ 次へ', () => {
  it('最初は見出し語だけ。「答え」で意味・例文・発音記号が出る', async () => {
    const { user } = await openRing();
    expect(headword()).toBe('apple');
    expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
    expect(screen.queryByText('appleの意味')).not.toBeInTheDocument();
    expect(primary()).toHaveTextContent('答え');

    await user.click(primary());
    const answer = screen.getByTestId('answer');
    expect(within(answer).getByText('appleの意味')).toBeInTheDocument();
    expect(within(answer).getByText('This is the apple example.')).toBeInTheDocument();
    expect(within(answer).getByText('appleの例文の訳。')).toBeInTheDocument();
    expect(within(answer).getByText('/apple/')).toBeInTheDocument();
    expect(within(answer).getByText('名詞')).toBeInTheDocument();
    expect(primary()).toHaveTextContent('次へ');
  });

  it('「答え」と「次へ」は同じ位置の同じボタン（同じ DOM 要素）で、ラベルだけが変わる', async () => {
    const { user } = await openRing();
    const button = primary();
    const bar = screen.getByTestId('bottom-bar');
    expect(bar).toContainElement(button);
    expect(within(bar).getAllByRole('button')).toHaveLength(1);

    const labels: string[] = [];
    // 3語を一周して終了画面まで
    for (let i = 0; i < 6; i++) {
      labels.push(button.textContent ?? '');
      await user.click(button);
      expect(primary()).toBe(button);
      expect(screen.getByTestId('bottom-bar')).toBe(bar);
    }
    labels.push(button.textContent ?? '');
    expect(labels).toEqual(['答え', '次へ', '答え', '次へ', '答え', '次へ', '次へ']);
    expect(screen.getByText('一周しました')).toBeInTheDocument();
  });

  it('「外す」は答え表示中だけ出て、主ボタンとは別の場所（カード内）にある', async () => {
    const { user } = await openRing();
    expect(screen.queryByRole('button', { name: '外す' })).not.toBeInTheDocument();
    await user.click(primary());
    const remove = screen.getByRole('button', { name: '外す' });
    expect(screen.getByTestId('answer')).toContainElement(remove);
    expect(screen.getByTestId('bottom-bar')).not.toContainElement(remove);
  });

  it('上部にレベル名 / リング名、周の進み具合、リングの残り数を表示する', async () => {
    const { user } = await openRing();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '高校1年生レベル / リング1',
    );
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 3');
    expect(screen.getByText('このリングの残り 3 / 3')).toBeInTheDocument();
    await user.click(primary());
    await user.click(primary());
    expect(screen.getByTestId('position')).toHaveTextContent('2 / 3');
  });
});

describe('学習画面: 一周したら終了', () => {
  it('循環せず、最後の単語の次は終了画面。「次へ」でリング選択に戻る', async () => {
    const { user } = await openRing();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(headword());
      await user.click(primary()); // 答え
      await user.click(primary()); // 次へ
    }
    expect(seen).toEqual(['apple', 'book', 'cat']);
    expect(screen.queryByTestId('headword')).not.toBeInTheDocument();
    expect(screen.getByText('一周しました')).toBeInTheDocument();
    expect(screen.getByText('この周で外した').nextSibling).toHaveTextContent('0語');
    expect(screen.getByText('このリングの残り').nextSibling).toHaveTextContent('3 / 3');
    expect(primary()).toHaveTextContent('次へ');

    await user.click(primary());
    expect(location()).toBe('/levels/hs1');
    // 一周し終えたら途中位置は残さない
    expect(loadLap('hs1', 1, 'all')).toBeNull();
  });

  it('終了画面に、この周で外した数・あやしい印を付けた数・残り数が出る', async () => {
    const { user } = await openRing();
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' })); // apple を外す
    await user.click(screen.getByRole('button', { name: /あやしい/ })); // book に印
    await user.click(primary());
    await user.click(primary());
    await user.click(primary());
    await user.click(primary());
    expect(screen.getByText('この周で外した').nextSibling).toHaveTextContent('1語');
    expect(screen.getByText('あやしい印を付けた').nextSibling).toHaveTextContent('1語');
    expect(screen.getByText('このリングの残り').nextSibling).toHaveTextContent('2 / 3');
  });

  it('全部外し終えたら完了メッセージ。開き直しても完了表示で、「次へ」でリング選択へ', async () => {
    const { user, unmount } = await openRing();
    for (let i = 0; i < 3; i++) {
      await user.click(primary());
      await user.click(screen.getByRole('button', { name: '外す' }));
    }
    expect(screen.getByText('リング完了！')).toBeInTheDocument();
    expect(primary()).toHaveTextContent('次へ');
    unmount();

    const again = await openRing();
    expect(screen.getByText('このリングは完了です')).toBeInTheDocument();
    await again.user.click(primary());
    expect(location()).toBe('/levels/hs1');
  });
});

describe('学習画面: 外す', () => {
  it('外すと次の単語へ進み、残り数が減り、保存される', async () => {
    const { user } = await openRing();
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' }));
    expect(headword()).toBe('book');
    expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
    expect(screen.getByText('このリングの残り 2 / 3')).toBeInTheDocument();
    await waitFor(() =>
      expect(savedProgress().removed).toMatchObject([
        { wordId: 'hs1:apple', levelId: 'hs1', ring: 1, checkStage: 0 },
      ]),
    );
  });

  it('「取り消す」で外した単語がリングに戻り、その単語の答え表示に戻る', async () => {
    const { user } = await openRing();
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' }));
    expect(screen.getByText('「apple」を外しました')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取り消す' }));
    expect(headword()).toBe('apple');
    expect(screen.getByTestId('answer')).toBeInTheDocument();
    expect(screen.getByText('このリングの残り 3 / 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '取り消す' })).not.toBeInTheDocument();
    await waitFor(() => expect(savedProgress().removed).toEqual([]));
  });

  it('取り消しの通知は数秒で消える', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = await openRing();
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' }));
    expect(screen.getByRole('button', { name: '取り消す' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(UNDO_MS + 100);
    });
    expect(screen.queryByRole('button', { name: '取り消す' })).not.toBeInTheDocument();
  });

  it('外した単語は次の周に出てこない', async () => {
    const { user, unmount } = await openRing();
    await user.click(primary());
    await user.click(primary()); // apple → 次へ
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' })); // book を外す
    await user.click(primary());
    await user.click(primary()); // cat → 終了
    expect(screen.getByText('一周しました')).toBeInTheDocument();
    unmount();

    const again = await openRing();
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 2');
    expect(headword()).toBe('apple');
    await again.user.click(primary());
    await again.user.click(primary());
    expect(headword()).toBe('cat');
  });
});

describe('学習画面: 途中から再開', () => {
  it('途中で抜けると位置が保存され、「続きから / 最初から」を選べる', async () => {
    const { user, unmount } = await openRing();
    await user.click(primary());
    await user.click(primary()); // book を表示中
    unmount();

    const second = await openRing();
    expect(screen.getByText('続きから始めますか？')).toBeInTheDocument();
    expect(screen.getByText(/2 \/ 3 まで進みました/)).toBeInTheDocument();
    expect(primary()).toHaveTextContent('続きから');
    await second.user.click(primary());
    expect(headword()).toBe('book');
    expect(screen.getByTestId('position')).toHaveTextContent('2 / 3');
    second.unmount();

    const third = await openRing();
    await third.user.click(screen.getByRole('button', { name: '最初から' }));
    expect(headword()).toBe('apple');
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 3');
  });
});

describe('学習画面: あやしいだけで回す（途中再開）', () => {
  it('途中で抜けたあとに印を外した単語は、続きから再開しても出ない', async () => {
    localStorage.setItem(
      LOCAL_PROGRESS_KEY,
      JSON.stringify({
        removed: [],
        flagged: [
          { wordId: 'hs1:cat', levelId: 'hs1', ring: 1, flaggedAt: '2026-01-01T00:00:00Z' },
        ],
      }),
    );
    // apple → book → cat の順で回していて、book まで進んだところで抜け、その後 book の印を外した状態
    saveLap('hs1', 1, 'flagged', {
      order: ['hs1:apple', 'hs1:book', 'hs1:cat'],
      index: 1,
      removed: [],
      flagged: [],
    });
    const { user } = await openRing(`${RING1}?mode=flagged`);
    expect(primary()).toHaveTextContent('続きから');
    await user.click(primary());
    expect(headword()).toBe('cat');
  });
});

describe('学習画面: シャッフル', () => {
  const big = makeRing(
    'hs1',
    1,
    Array.from({ length: 12 }, (_, i) => `word${i}`),
  );

  it('ON なら周の開始時に並べ替え、途中から再開しても同じ順番を保つ', async () => {
    installData([big]);
    setShuffle(true);
    const { user, unmount } = await openRing();
    const order = loadLap('hs1', 1, 'all')!.order;
    expect([...order].sort()).toEqual(big.words.map((w) => w.id).sort());
    expect(order).not.toEqual(big.words.map((w) => w.id));

    const seen: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(headword());
      await user.click(primary());
      await user.click(primary());
    }
    unmount();

    const again = await openRing();
    await again.user.click(primary()); // 続きから
    expect(loadLap('hs1', 1, 'all')!.order).toEqual(order);
    for (let i = 4; i < 12; i++) {
      seen.push(headword());
      await again.user.click(primary());
      await again.user.click(primary());
    }
    const byId = new Map(big.words.map((w) => [w.id, w.headword]));
    expect(seen).toEqual(order.map((id) => byId.get(id)));
    expect(screen.getByText('一周しました')).toBeInTheDocument();
  });

  it('1語目のまま抜けても、開き直したときに順番が変わらない', async () => {
    installData([big]);
    setShuffle(true);
    const first = await openRing();
    const order = loadLap('hs1', 1, 'all')!.order;
    const head = headword();
    first.unmount();
    for (let i = 0; i < 3; i++) {
      const again = await openRing();
      expect(headword()).toBe(head);
      expect(loadLap('hs1', 1, 'all')!.order).toEqual(order);
      again.unmount();
    }
  });

  it('OFF ならデータの並び順', async () => {
    installData([big]);
    await openRing();
    expect(loadLap('hs1', 1, 'all')!.order).toEqual(big.words.map((w) => w.id));
  });
});

describe('学習画面: あやしい印', () => {
  it('問題表示中でも答え表示中でも切り替えられ、見出し語の横に印が出る', async () => {
    const { user } = await openRing();
    const toggle = () => screen.getByRole('button', { name: /あやしい/ });
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: 'あやしい印' })).toBeInTheDocument();
    await waitFor(() => expect(savedProgress().flagged).toMatchObject([{ wordId: 'hs1:apple' }]));

    await user.click(primary());
    await user.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('img', { name: 'あやしい印' })).not.toBeInTheDocument();
    await waitFor(() => expect(savedProgress().flagged).toEqual([]));
  });

  it('外すと印は自動的に外れ、取り消すと印も戻る', async () => {
    const { user } = await openRing();
    await user.click(screen.getByRole('button', { name: /あやしい/ }));
    await user.click(primary());
    await user.click(screen.getByRole('button', { name: '外す' }));
    await waitFor(() => expect(savedProgress().flagged).toEqual([]));
    await user.click(screen.getByRole('button', { name: '取り消す' }));
    expect(screen.getByRole('img', { name: 'あやしい印' })).toBeInTheDocument();
    await waitFor(() => expect(savedProgress().flagged).toMatchObject([{ wordId: 'hs1:apple' }]));
  });

  it('「あやしいだけで回す」は印付きの単語だけを出し、一周したら終了する', async () => {
    const first = await openRing();
    await first.user.keyboard('m'); // apple
    await first.user.click(primary());
    await first.user.click(primary());
    await first.user.click(primary());
    await first.user.click(primary());
    await first.user.keyboard('m'); // cat
    first.unmount();

    const { user } = await openRing(`${RING1}?mode=flagged`);
    expect(screen.getByText('あやしいだけ')).toBeInTheDocument();
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 2');
    expect(headword()).toBe('apple');
    await user.click(primary());
    await user.click(primary());
    expect(headword()).toBe('cat');
    await user.click(primary());
    await user.click(primary());
    expect(screen.getByText('一周しました')).toBeInTheDocument();
    await user.click(primary());
    expect(location()).toBe('/levels/hs1');
  });

  it('印付きの単語が無いリングを「あやしいだけ」で開くと、その旨を表示する', async () => {
    await openRing(`${RING1}?mode=flagged`);
    expect(screen.getByText('あやしい単語はありません')).toBeInTheDocument();
    expect(primary()).toHaveTextContent('次へ');
  });
});

describe('学習画面: キーボード操作', () => {
  it('Space / Enter で 答え ⇔ 次へ、X で外す、M であやしい', async () => {
    const { user } = await openRing();
    await user.keyboard(' ');
    expect(screen.getByTestId('answer')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(headword()).toBe('book');
    expect(screen.queryByTestId('answer')).not.toBeInTheDocument();

    await user.keyboard('x'); // 答えを見る前は外せない
    expect(headword()).toBe('book');
    await user.keyboard('m');
    expect(screen.getByRole('img', { name: 'あやしい印' })).toBeInTheDocument();
    await user.keyboard(' ');
    await user.keyboard('x');
    expect(headword()).toBe('cat');
    await waitFor(() => expect(savedProgress().removed).toMatchObject([{ wordId: 'hs1:book' }]));
  });

  it('クリックでフォーカスが残ったボタンがあっても、Space は1回分だけ進む', async () => {
    const { user } = await openRing();
    await user.click(primary()); // 主ボタンにフォーカスが残る
    expect(screen.getByTestId('answer')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(headword()).toBe('book');
    expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
  });

  it('マウスで「あやしい」を押した直後でも、Space は主ボタン（答え）として働く', async () => {
    const { user } = await openRing();
    const toggle = screen.getByRole('button', { name: /あやしい/ });
    await user.click(toggle); // フォーカスが「あやしい」に残る
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByTestId('answer')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-pressed', 'true'); // 印は切り替わらない
    await user.keyboard('{Enter}');
    expect(headword()).toBe('book');
  });

  it('Tab キーで移動したボタンでは、Space はそのボタンを押す（キーボードだけでも全操作できる）', async () => {
    const { user } = await openRing();
    await user.tab();
    await user.tab();
    await user.tab();
    const toggle = screen.getByRole('button', { name: /あやしい/ });
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
  });

  it('終了画面でも Space は「次へ」（リング選択に戻る）', async () => {
    const { user } = await openRing();
    await user.keyboard('      '); // 3語 × (答え → 次へ)
    expect(screen.getByText('一周しました')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(location()).toBe('/levels/hs1');
  });

  it('Esc でリング選択に戻り、途中位置は保存される', async () => {
    const { user } = await openRing();
    await user.keyboard(' ');
    await user.keyboard(' ');
    await user.keyboard('{Escape}');
    expect(location()).toBe('/levels/hs1');
    expect(loadLap('hs1', 1, 'all')).toMatchObject({ index: 1 });
  });

  it('P で発音する（対応ブラウザのみボタンを表示）', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak: speakMock,
      cancel: cancelMock,
      speaking: true,
      pending: false,
      getVoices: () => [],
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        voice = null;
        constructor(public text: string) {}
      },
    );
    const { user } = await openRing();
    await user.keyboard('p');
    await user.click(screen.getByRole('button', { name: '発音' }));
    expect(speakMock).toHaveBeenCalledTimes(2);
    expect(cancelMock).toHaveBeenCalledTimes(2); // 連打しても重ならない
    expect(speakMock.mock.calls[0]?.[0]).toMatchObject({ text: 'apple', lang: 'en-US' });
  });

  it('発音に非対応のブラウザでは「発音」ボタンを出さない', async () => {
    await openRing();
    expect(screen.queryByRole('button', { name: '発音' })).not.toBeInTheDocument();
  });

  it('? でショートカット一覧を開閉できる。開いている間は他のキーは効かない', async () => {
    const { user } = await openRing();
    await user.keyboard('?');
    const dialog = screen.getByRole('dialog', { name: 'キーボード操作' });
    expect(within(dialog).getByText('外す（答え表示中のみ）')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(location()).toBe(RING1);
  });
});

describe('学習画面: 日→英モード', () => {
  it('表側は意味だけ。「答え」で英単語・発音記号・例文が出る', async () => {
    setReverse(true);
    const { user } = await openRing();
    expect(screen.queryByTestId('headword')).not.toBeInTheDocument();
    expect(screen.getByText('appleの意味')).toBeInTheDocument();
    expect(screen.queryByText('This is the apple example.')).not.toBeInTheDocument();
    expect(primary()).toHaveTextContent('答え');

    await user.click(primary());
    const answer = screen.getByTestId('answer');
    expect(within(answer).getByTestId('headword')).toHaveTextContent('apple');
    expect(within(answer).getByText('/apple/')).toBeInTheDocument();
    expect(within(answer).getByText('This is the apple example.')).toBeInTheDocument();
    // 意味は表側にあるので、答えの中では繰り返さない
    expect(within(answer).queryByText('appleの意味')).not.toBeInTheDocument();
    expect(primary()).toHaveTextContent('次へ');
  });

  it('答えを開く前は発音ボタンを押せない（英単語が分かってしまうため）。ボタンの位置は変えない', async () => {
    const synth = {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: () => [],
      speaking: false,
      pending: false,
    };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', function () {});
    try {
      setReverse(true);
      const { user } = await openRing();
      const speakButton = screen.getByRole('button', { name: '発音' });
      expect(speakButton).toBeDisabled();
      await user.keyboard('p');
      expect(synth.speak).not.toHaveBeenCalled();
      await user.click(primary());
      expect(screen.getByRole('button', { name: '発音' })).toBe(speakButton);
      expect(speakButton).toBeEnabled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('外す・次へ・「答え」と「次へ」が同じボタンであることは英→日と同じ', async () => {
    setReverse(true);
    const { user } = await openRing();
    const button = primary();
    await user.click(button);
    await user.click(screen.getByRole('button', { name: '外す' }));
    expect(primary()).toBe(button);
    expect(savedProgress().removed).toHaveLength(1);
  });
});

describe('外した単語・あやしい印は方向ごとに別々', () => {
  it('英→日で外した単語は、日→英では残っている。あやしい印も別々', async () => {
    const first = await openRing();
    await first.user.click(primary());
    await first.user.click(screen.getByRole('button', { name: '外す' }));
    expect(headword()).not.toBe('apple');
    await first.user.click(screen.getByRole('button', { name: /あやしい/ }));
    first.unmount();

    setReverse(true);
    const { user } = await openRing();
    // 日→英では apple がまだ残っていて、印も付いていない
    expect(screen.getByText('appleの意味')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /あやしい/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.click(primary());
    expect(within(screen.getByTestId('answer')).getByTestId('headword')).toHaveTextContent('apple');

    const saved = savedProgress();
    expect(saved.removed.map((e: { direction: string }) => e.direction)).toEqual(['en-ja']);
    expect(saved.flagged.map((e: { direction: string }) => e.direction)).toEqual(['en-ja']);
  });

  it('トップとリング選択のスイッチで切り替えると、外れた単語の数が切り替わる', async () => {
    const first = await openRing();
    await first.user.click(primary());
    await first.user.click(screen.getByRole('button', { name: '外す' }));
    first.unmount();

    const { user } = renderApp('/');
    const link = await screen.findByRole('link', { name: /外れた単語一覧/ });
    expect(link).toHaveTextContent('1語');
    await user.click(screen.getByRole('switch', { name: /日→英モード/ }));
    expect(screen.getByRole('link', { name: /外れた単語一覧/ })).toHaveTextContent('0語');
    await user.click(screen.getByRole('switch', { name: /日→英モード/ }));
    expect(screen.getByRole('link', { name: /外れた単語一覧/ })).toHaveTextContent('1語');
  });
});
