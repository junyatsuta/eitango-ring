import { screen, waitFor, within } from '@testing-library/react';
import { LOCAL_PROGRESS_KEY } from '../lib/progress/LocalProgressStore';
import { getReverse, getShuffle, saveLap } from '../lib/session';
import { installData, makeClock, renderApp } from '../test/helpers';

const location = () => screen.getByTestId('location').textContent;
const saved = () => JSON.parse(localStorage.getItem(LOCAL_PROGRESS_KEY) ?? '{}');

function seed(
  removed: [string, string, number, string][],
  flagged: [string, string, number][] = [],
) {
  localStorage.setItem(
    LOCAL_PROGRESS_KEY,
    JSON.stringify({
      removed: removed.map(([wordId, levelId, ring, removedAt]) => ({
        wordId,
        levelId,
        ring,
        removedAt,
        checkStage: 0,
        nextCheckAt: '2099-01-01T00:00:00.000Z',
      })),
      flagged: flagged.map(([wordId, levelId, ring]) => ({
        wordId,
        levelId,
        ring,
        flaggedAt: '2026-01-01T00:00:00.000Z',
      })),
    }),
  );
}

beforeEach(() => installData());

describe('レベル選択画面', () => {
  it('全レベルと「残り / 全部」を表示し、データの無いレベルは準備中', async () => {
    seed([['hs1:apple', 'hs1', 1, '2026-01-01T00:00:00.000Z']]);
    renderApp('/');
    const hs1 = (await screen.findByText('高校1年生レベル')).closest('li')!;
    expect(hs1).toHaveTextContent('残り 4 / 5');
    expect(screen.getByText('ジャンル別英単語').closest('li')).toHaveTextContent('残り 2 / 2');
    const univ = screen.getByText('大学レベル').closest('li')!;
    expect(univ).toHaveTextContent('準備中');
    expect(within(univ).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /外れた単語一覧/ })).toHaveTextContent('1語');
    expect(screen.getByRole('link', { name: /あやしい単語一覧/ })).toHaveTextContent('0語');
  });

  it('グループ見出しごとにレベルを並べ、グループ全体の残りを表示する', async () => {
    seed([['hs1:apple', 'hs1', 1, '2026-01-01T00:00:00.000Z']]);
    renderApp('/');
    await screen.findByText('高校1年生レベル');
    const heads = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(heads).toEqual(['学校・受験', '会話・ジャンル']);
    const school = screen.getByRole('region', { name: '学校・受験' });
    expect(school).toHaveTextContent('残り 4 / 5');
    expect(
      within(school)
        .getAllByRole('listitem')
        .map((li) => li.querySelector('span span')?.textContent),
    ).toEqual(['高校1年生レベル', '大学レベル']);
    expect(screen.getByRole('region', { name: '会話・ジャンル' })).toHaveTextContent('残り 2 / 2');
    // order は「オススメの学習順」として丸の数字で表示する（グループをまたいで通し番号）
    expect(screen.getByRole('img', { name: 'オススメ順 1番' })).toHaveTextContent('1');
    expect(screen.getByRole('img', { name: 'オススメ順 3番' })).toHaveTextContent('3');
    expect(screen.getByText(/オススメの学習順/)).toBeInTheDocument();
  });

  it('レベルを選ぶとリング選択へ進む', async () => {
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('link', { name: /高校1年生レベル/ }));
    expect(location()).toBe('/levels/hs1');
    expect(screen.getByRole('heading', { level: 1, name: '高校1年生レベル' })).toBeInTheDocument();
  });
});

describe('リング選択画面', () => {
  it('リングごとの残り数、完了、途中、あやしい n語 を表示する', async () => {
    seed(
      [
        ['hs1:dog', 'hs1', 2, '2026-01-01T00:00:00.000Z'],
        ['hs1:egg', 'hs1', 2, '2026-01-02T00:00:00.000Z'],
      ],
      [
        ['hs1:apple', 'hs1', 1],
        ['hs1:cat', 'hs1', 1],
      ],
    );
    saveLap('hs1', 1, 'all', {
      order: ['hs1:apple', 'hs1:book', 'hs1:cat'],
      index: 1,
      removed: [],
      flagged: [],
    });
    renderApp('/levels/hs1');
    const ring1 = (await screen.findByText('リング1')).closest('li')!;
    const ring2 = screen.getByText('リング2').closest('li')!;
    expect(ring1).toHaveTextContent('残り 3 / 3');
    expect(ring1).toHaveTextContent('途中');
    expect(ring1).toHaveTextContent('あやしい 2語');
    expect(within(ring1).getByRole('link', { name: 'あやしいだけで回す' })).toHaveAttribute(
      'href',
      '/levels/hs1/rings/1?mode=flagged',
    );
    expect(ring2).toHaveTextContent('残り 0 / 2');
    expect(ring2).toHaveTextContent('完了');
    expect(
      within(ring2).queryByRole('link', { name: 'あやしいだけで回す' }),
    ).not.toBeInTheDocument();
    // レベル全体の残り
    expect(screen.getByRole('main')).toHaveTextContent('残り 3 / 5');
  });

  it('ジャンル別レベルではジャンル名を表示する', async () => {
    renderApp('/levels/genre');
    expect(await screen.findByText('野菜')).toBeInTheDocument();
    expect(screen.queryByText('リング1')).not.toBeInTheDocument();
  });

  it('シャッフルの ON/OFF を切り替えると端末に保存される', async () => {
    const { user, unmount } = renderApp('/levels/hs1');
    const toggle = await screen.findByRole('switch', { name: /シャッフル/ });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(getShuffle()).toBe(true);
    unmount();
    renderApp('/levels/hs1');
    expect(await screen.findByRole('switch', { name: /シャッフル/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('日→英モードの ON/OFF を切り替えると端末に保存される', async () => {
    const { user, unmount } = renderApp('/levels/hs1');
    const toggle = await screen.findByRole('switch', { name: /日→英モード/ });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(getReverse()).toBe(true);
    // シャッフルとは別の設定
    expect(getShuffle()).toBe(false);
    unmount();
    renderApp('/levels/hs1');
    expect(await screen.findByRole('switch', { name: /日→英モード/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('存在しないレベル・リングはトップ／リング選択へ戻す', async () => {
    const a = renderApp('/levels/nope');
    await screen.findByRole('heading', { name: '英単語リング' });
    a.unmount();
    renderApp('/levels/hs1/rings/99');
    await screen.findByRole('heading', { level: 1, name: '高校1年生レベル' });
    expect(location()).toBe('/levels/hs1');
  });
});

describe('外れた単語一覧', () => {
  beforeEach(() =>
    seed([
      ['hs1:apple', 'hs1', 1, '2026-01-01T00:00:00.000Z'],
      ['genre:kale', 'genre', 1, '2026-01-03T00:00:00.000Z'],
      ['hs1:dog', 'hs1', 2, '2026-01-02T00:00:00.000Z'],
    ]),
  );

  const words = () =>
    screen
      .getAllByRole('listitem')
      .map((li) => within(li).getAllByRole('button')[0]!.firstChild!.textContent);

  it('外した日時の新しい順に並ぶ', async () => {
    renderApp('/removed');
    await screen.findByText('kale');
    expect(words()).toEqual(['kale', 'dog', 'apple']);
  });

  it('レベル・リングで絞り込める', async () => {
    const { user } = renderApp('/removed');
    await screen.findByText('kale');
    const ringSelect = screen.getByLabelText('リング');
    expect(ringSelect).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('レベル'), '高校1年生レベル');
    expect(words()).toEqual(['dog', 'apple']);
    await user.selectOptions(ringSelect, 'リング2');
    expect(words()).toEqual(['dog']);
    await user.selectOptions(screen.getByLabelText('レベル'), 'ジャンル別英単語');
    expect(words()).toEqual(['kale']);
    expect(
      within(screen.getByLabelText('リング')).getByRole('option', { name: '野菜' }),
    ).toBeInTheDocument();
  });

  it('グループ → レベル → リングの順に絞り込める', async () => {
    const { user } = renderApp('/removed');
    await screen.findByText('kale');
    await user.selectOptions(screen.getByLabelText('グループ'), '会話・ジャンル');
    expect(words()).toEqual(['kale']);
    expect(
      within(screen.getByLabelText('レベル')).queryByRole('option', { name: '高校1年生レベル' }),
    ).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('グループ'), '学校・受験');
    expect(words()).toEqual(['dog', 'apple']);
    await user.selectOptions(screen.getByLabelText('レベル'), '高校1年生レベル');
    await user.selectOptions(screen.getByLabelText('リング'), 'リング2');
    expect(words()).toEqual(['dog']);
  });

  it('単語をタップすると答え（意味・例文）が見られる', async () => {
    const { user } = renderApp('/removed');
    const toggle = (await screen.findByText('dog')).closest('button')!;
    expect(screen.queryByText('dogの意味')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('dogの意味')).toBeInTheDocument();
    expect(screen.getByText('This is the dog example.')).toBeInTheDocument();
  });

  it('「戻す」で元のリングに戻り、残り数が元に戻る', async () => {
    const { user, unmount } = renderApp('/removed');
    await screen.findByText('dog');
    await user.click(screen.getByRole('button', { name: 'dog を戻す' }));
    expect(words()).toEqual(['kale', 'apple']);
    await waitFor(() => expect(saved().removed).toHaveLength(2));
    unmount();

    renderApp('/levels/hs1');
    expect((await screen.findByText('リング2')).closest('li')).toHaveTextContent('残り 2 / 2');
  });

  it('外した単語が無いときは案内を表示する', async () => {
    localStorage.clear();
    renderApp('/removed');
    expect(await screen.findByText(/外した単語はまだありません/)).toBeInTheDocument();
  });
});

describe('あやしい単語一覧', () => {
  it('印の付いた単語を一覧し、答えを見たり印を外したりできる', async () => {
    seed(
      [],
      [
        ['hs1:apple', 'hs1', 1],
        ['genre:leek', 'genre', 1],
      ],
    );
    const { user } = renderApp('/flagged', { clock: makeClock().clock });
    await user.click((await screen.findByText('leek')).closest('button')!);
    expect(screen.getByText('leekの意味')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'apple を印を外す' }));
    expect(screen.queryByText('apple')).not.toBeInTheDocument();
    await waitFor(() => expect(saved().flagged).toMatchObject([{ wordId: 'genre:leek' }]));
  });
});
