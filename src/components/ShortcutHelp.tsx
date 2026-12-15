import { useEffect, useRef } from 'react';
import buttons from './buttons.module.css';
import styles from './ShortcutHelp.module.css';

export type ShortcutItem = { keys: string; action: string };

/** キーボードショートカット一覧（「?」キーまたはボタンで開閉） */
export default function ShortcutHelp({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: ShortcutItem[];
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="shortcut-help-title" className={styles.title}>
          キーボード操作
        </h2>
        <dl className={styles.list}>
          {items.map((item) => (
            <div key={item.keys} className={styles.row}>
              <dt>
                {item.keys.split(' / ').map((k, i) => (
                  <span key={k}>
                    {i > 0 && ' / '}
                    <kbd className={styles.kbd}>{k}</kbd>
                  </span>
                ))}
              </dt>
              <dd>{item.action}</dd>
            </div>
          ))}
        </dl>
        <button ref={closeRef} type="button" className={buttons.ghost} onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  );
}
