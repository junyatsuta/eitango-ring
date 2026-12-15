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

function isControl(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('button, a[href], summary, [role="button"]') !== null
  );
}

export function useShortcuts(map: ShortcutMap, enabled = true): void {
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  });

  useEffect(() => {
    if (!enabled) return;
    let swallowSpaceUp = false;
    // Tab キーで移動してきたボタン・リンクにフォーカスがある間だけ、Space/Enter を本来の動作に任せる。
    // （:focus-visible はマウスでフォーカスした要素にも一致することがあるので、自前で追跡する）
    let tabFocused = false;
    const onPointerDown = () => {
      tabFocused = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        tabFocused = true;
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      const handler = mapRef.current[key];
      if (!handler) return;
      const activates = key === ' ' || key === 'enter';
      if (activates && tabFocused && isControl(e.target)) return;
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
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);
}
