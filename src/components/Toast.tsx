import type { ReactNode } from 'react';
import styles from './Toast.module.css';

/** 画面下部の固定ボタンのすぐ上に出す通知（「外しました［取り消す］」など） */
export default function Toast({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <div className={styles.wrap}>
      <div className={styles.toast} role="status">
        <span className={styles.text}>{children}</span>
        {action && (
          <button type="button" className={styles.action} onClick={action.onPress}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
