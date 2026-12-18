import { screen, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { LOCAL_PROGRESS_KEY } from '../lib/progress/LocalProgressStore';
import type { RemovedEntry } from '../lib/progress/ProgressStore';
import { setReverse } from '../lib/session';
import { installData, makeClock, makeRing, renderApp } from '../test/helpers';

const primary = () => screen.getByTestId('primary');
const headword = () => screen.getByTestId('headword').textContent;
const location = () => screen.getByTestId('location').textContent;
const saved = (): RemovedEntry[] =>
  JSON.parse(localStorage.getItem(LOCAL_PROGRESS_KEY) ?? '{"removed":[]}').removed;

beforeEach(() => {
  installData();
  // 二度押し防止の待ち時間を待たずに済むよう、Date.now() を呼ぶたびに1秒進める
  let t = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => (t += 1000));
});

/** 学習画面で apple を外す */
async function removeApple(clock: () => Date) {
  const { user, unmount } = renderApp('/levels/hs1/rings/1', { clock });
  await user.click(await screen.findByTestId('primary'));
  await user.click(screen.getByRole('button', { name: '外す' }));
  await waitFor(() => expect(saved()).toHaveLength(1));
  unmount();
}

/** トップを開き、抜き打ちチェックの案内（あれば）を返す */
async function openTop(clock: () => Date) {
  const view = renderApp('/', { clock });
  await screen.findByRole('heading', { name: '英単語リング' });
  return { ...view, banner: screen.queryByRole('link', { name: /抜き打ちチェック/ }) };
}

describe('抜き打ちチェック', () => {
  it('外してから 7日 → 30日 → 90日 でトップに案内が出て、3回覚えていたら完全に覚えた扱いになる', async () => {
    const time = makeClock('2026-01-01T09:00:00.000Z');
    await removeApple(time.clock);

    // 6日後: まだ出ない
    time.advanceDays(6);
    let top = await openTop(time.clock);
    expect(top.banner).toBeNull();
    top.unmount();

    const steps: { wait: number; early: number; stage: number }[] = [
      { wait: 1, early: 0, stage: 1 }, // 外してから7日後
      { wait: 30, early: 29, stage: 2 }, // その30日後
      { wait: 90, early: 89, stage: 3 }, // その90日後
    ];
    for (const step of steps) {
      if (step.early > 0) {
        time.advanceDays(step.early);
        top = await openTop(time.clock);
        expect(top.banner).toBeNull();
        top.unmount();
        time.advanceDays(step.wait - step.early);
      } else {
        time.advanceDays(step.wait);
      }
      top = await openTop(time.clock);
      expect(top.banner).toHaveTextContent('抜き打ちチェック 1語');
      await top.user.click(top.banner!);
      await screen.findByTestId('headword');
      expect(location()).toBe('/check');
      expect(headword()).toBe('apple');
      expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
      expect(primary()).toHaveTextContent('答え');
      await top.user.click(primary());
      expect(primary()).toHaveTextContent('覚えてた');
      await top.user.click(primary());
      expect(screen.getByText('チェック終了')).toBeInTheDocument();
      await waitFor(() => expect(saved()[0]?.checkStage).toBe(step.stage));
      await top.user.click(primary()); // 次へ → トップ
      expect(location()).toBe('/');
      top.unmount();
    }

    expect(saved()[0]).toMatchObject({ checkStage: 3, nextCheckAt: null });
    time.advanceDays(365);
    top = await openTop(time.clock);
    expect(top.banner).toBeNull();
  });

  it('「答え」と「覚えてた」は同じボタン。「忘れてた（戻す）」は離れた位置（カード内）にある', async () => {
    const time = makeClock();
    await removeApple(time.clock);
    time.advanceDays(7);
    const { user } = renderApp('/check', { clock: time.clock });
    const button = await screen.findByTestId('primary');
    expect(screen.queryByRole('button', { name: '忘れてた（戻す）' })).not.toBeInTheDocument();
    await user.click(button);
    expect(primary()).toBe(button);
    expect(button).toHaveTextContent('覚えてた');
    const forgot = screen.getByRole('button', { name: '忘れてた（戻す）' });
    expect(screen.getByTestId('answer')).toContainElement(forgot);
    expect(screen.getByTestId('bottom-bar')).not.toContainElement(forgot);
  });

  it('「答え」を二度押ししても、答えを見ないまま「覚えてた」は記録されない', async () => {
    const time = makeClock();
    await removeApple(time.clock);
    time.advanceDays(7);
    vi.spyOn(Date, 'now').mockReturnValue(5_000_000); // 時間が進まない＝間を置かない連打
    const { user } = renderApp('/check', { clock: time.clock });
    await user.click(await screen.findByTestId('primary'));
    await user.click(primary());
    await user.click(primary());
    expect(screen.getByTestId('answer')).toBeInTheDocument();
    expect(headword()).toBe('apple');
    expect(saved()[0]).toMatchObject({ checkStage: 0 });

    vi.spyOn(Date, 'now').mockReturnValue(5_000_400); // 少し間を置けば押せる
    await user.click(primary());
    expect(screen.getByText('チェック終了')).toBeInTheDocument();
  });

  it('「忘れてた」を押すと元のリングに戻る（チェック段階はリセット）', async () => {
    const time = makeClock();
    await removeApple(time.clock);
    time.advanceDays(7);
    const { user, unmount } = renderApp('/check', { clock: time.clock });
    await user.click(await screen.findByTestId('primary'));
    await user.click(screen.getByRole('button', { name: '忘れてた（戻す）' }));
    expect(screen.getByText('忘れてた（リングに戻した）').nextSibling).toHaveTextContent('1語');
    await waitFor(() => expect(saved()).toEqual([]));
    unmount();

    // 元のリングの元の位置（先頭）に戻っている
    const ring = renderApp('/levels/hs1/rings/1', { clock: time.clock });
    await screen.findByTestId('primary');
    await ring.user.click(screen.getByRole('button', { name: '最初から' }));
    expect(headword()).toBe('apple');
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 3');
  });

  it('キーボード: Space で 答え → 覚えてた、R で忘れてた、Esc でトップへ', async () => {
    const time = makeClock();
    const { user, unmount } = renderApp('/levels/hs1/rings/1', { clock: time.clock });
    await screen.findByTestId('primary');
    await user.keyboard(' x x'); // apple, book を外す
    await waitFor(() => expect(saved()).toHaveLength(2));
    unmount();

    time.advanceDays(7);
    const check = renderApp('/check', { clock: time.clock });
    await screen.findByTestId('primary');
    await check.user.keyboard('r'); // 答えを見る前は効かない
    expect(saved()).toHaveLength(2);
    await check.user.keyboard('  '); // 答え → 覚えてた
    await check.user.keyboard(' r'); // 答え → 忘れてた
    expect(screen.getByText('チェック終了')).toBeInTheDocument();
    await waitFor(() => expect(saved()).toMatchObject([{ wordId: 'hs1:apple', checkStage: 1 }]));
    await check.user.keyboard('{Escape}');
    expect(location()).toBe('/');
  });

  it('1回のチェックは最大20語。残りは次の回に出る', async () => {
    const ring = makeRing(
      'hs1',
      1,
      Array.from({ length: 25 }, (_, i) => `word${i}`),
    );
    installData([ring]);
    const time = makeClock();
    // 方向を持たない古い形式で保存しておく（英→日として読まれることも確かめる）
    const removed: Omit<RemovedEntry, 'direction'>[] = ring.words.map((w, i) => ({
      wordId: w.id,
      levelId: 'hs1',
      ring: 1,
      removedAt: new Date(time.clock().getTime() + i * 1000).toISOString(),
      checkStage: 0,
      nextCheckAt: new Date(time.clock().getTime() + i * 1000).toISOString(),
    }));
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify({ removed, flagged: [] }));
    time.advanceDays(1);

    const top = await openTop(time.clock);
    expect(top.banner).toHaveTextContent('抜き打ちチェック 25語');
    const check = top;
    await check.user.click(top.banner!);
    await screen.findByTestId('headword');
    expect(screen.getByTestId('position')).toHaveTextContent('1 / 20');
    expect(headword()).toBe('word0'); // 期限の古い順
    await check.user.keyboard(' '.repeat(40));
    expect(screen.getByText('チェック終了')).toBeInTheDocument();
    expect(screen.getByText('覚えてた').nextSibling).toHaveTextContent('20語');
    expect(screen.getByText(/あと 5語/)).toBeInTheDocument();
    await check.user.click(primary());
    expect(screen.getByRole('link', { name: /抜き打ちチェック/ })).toHaveTextContent('5語');
  });

  it('期限の来た単語が無ければその旨を表示し、「次へ」でトップに戻る', async () => {
    const { user } = renderApp('/check');
    expect(await screen.findByText('いまチェックする単語はありません')).toBeInTheDocument();
    await user.click(primary());
    expect(location()).toBe('/');
  });

  it('外れた単語一覧に次回チェック日が出る', async () => {
    const time = makeClock('2026-01-01T03:00:00.000Z');
    await removeApple(time.clock);
    renderApp('/removed', { clock: time.clock });
    const item = (await screen.findByText('apple')).closest('li')!;
    expect(within(item).getByText(/次回チェック 2026\/1\/8/)).toBeInTheDocument();
  });
});

describe('抜き打ちチェック: 日→英モード', () => {
  it('日→英で外した単語は日→英のチェックに出て、表側は意味だけ。英→日のチェックには出ない', async () => {
    const time = makeClock('2026-01-01T09:00:00.000Z');
    setReverse(true);
    await removeApple(time.clock);
    time.advanceDays(7);

    // 英→日に切り替えると、チェック待ちは無い
    setReverse(false);
    let top = await openTop(time.clock);
    expect(top.banner).toBeNull();
    top.unmount();

    setReverse(true);
    top = await openTop(time.clock);
    expect(top.banner).toHaveTextContent('抜き打ちチェック 1語');
    await top.user.click(top.banner!);
    await screen.findByTestId('primary');
    expect(location()).toBe('/check');
    expect(screen.queryByTestId('headword')).not.toBeInTheDocument();
    expect(screen.getByText('appleの意味')).toBeInTheDocument();
    await top.user.click(primary());
    expect(within(screen.getByTestId('answer')).getByTestId('headword')).toHaveTextContent('apple');
    expect(primary()).toHaveTextContent('覚えてた');
  });
});
