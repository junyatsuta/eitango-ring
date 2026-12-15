import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

const routes: [string, string][] = [
  ['/', 'レベル選択'],
  ['/levels/hs1', 'リング選択'],
  ['/levels/hs1/rings/1', '学習'],
  ['/check', '抜き打ちチェック'],
  ['/removed', '外れた単語一覧'],
  ['/flagged', 'あやしい単語一覧'],
];

describe('ルーティング', () => {
  it.each(routes)('%s に画面が表示される', (path, heading) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  });
});
