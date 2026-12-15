// キーボード操作（SPEC 3.3.1）
import { useEffect, useRef } from 'react';

/** キー名（小文字。Space は ' '、Enter は 'enter'、Esc は 'escape'）→ 動作 */
export type ShortcutMap = Partial<Record<string, () => void>>;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

/** Tab キーで移動してきたボタン・リンクにフォーカスがあるか（その場合は Space/Enter を本来の動作に任せる） */
function isKeyboardFocusedControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (!target.closest('button, a[href], summary, [role="button"]')) return false;
  try {
    return target.matches(':focus-visible');
  } catch {
    return false;
  }
}

export function useShortcuts(map: ShortcutMap, enabled = true): void {
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  });

  useEffect(() => {
    if (!enabled) return;
    let swallowSpaceUp = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      const handler = mapRef.current[key];
      if (!handler) return;
      const activates = key === ' ' || key === 'enter';
      if (activates && isKeyboardFocusedControl(e.target)) return;
      // Space のページスクロールと、フォーカス中のボタンの二重実行を止める
      e.preventDefault();
      if (key === ' ') swallowSpaceUp = true;
      if (e.repeat) return;
      handler();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && swallowSpaceUp) {
        swallowSpaceUp = false;
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);
}
