import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { useShortcuts, type ShortcutMap } from './useShortcuts';

function Harness({ map }: { map: ShortcutMap }) {
  useShortcuts(map);
  return (
    <>
      <input aria-label="入力欄" />
      <select aria-label="選択">
        <option>a</option>
      </select>
    </>
  );
}

describe('useShortcuts', () => {
  it('入力欄にフォーカスがあるときは無効', () => {
    const space = vi.fn();
    const x = vi.fn();
    render(<Harness map={{ ' ': space, x }} />);
    fireEvent.keyDown(screen.getByLabelText('入力欄'), { key: 'x' });
    fireEvent.keyDown(screen.getByLabelText('入力欄'), { key: ' ' });
    fireEvent.keyDown(screen.getByLabelText('選択'), { key: ' ' });
    expect(space).not.toHaveBeenCalled();
    expect(x).not.toHaveBeenCalled();
  });

  it('Space のページスクロールを止める（既定動作をキャンセルする）', () => {
    const space = vi.fn();
    render(<Harness map={{ ' ': space }} />);
    const notCancelled = fireEvent.keyDown(document.body, { key: ' ' });
    expect(notCancelled).toBe(false);
    expect(space).toHaveBeenCalledTimes(1);
  });

  it('大文字でも動き、押しっぱなし（リピート）や Ctrl/Meta との同時押しでは動かない', () => {
    const x = vi.fn();
    render(<Harness map={{ x }} />);
    fireEvent.keyDown(document.body, { key: 'X' });
    expect(x).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: 'x', repeat: true });
    fireEvent.keyDown(document.body, { key: 'x', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'x', metaKey: true });
    expect(x).toHaveBeenCalledTimes(1);
  });

  it('登録していないキーは既定動作のまま', () => {
    render(<Harness map={{ x: vi.fn() }} />);
    expect(fireEvent.keyDown(document.body, { key: 'a' })).toBe(true);
  });
});
