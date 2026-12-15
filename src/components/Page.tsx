import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Page.module.css';

type Props = {
  title: ReactNode;
  /** 戻るリンク（トップでは省略） */
  back?: { to: string; label: string };
  /** ヘッダー右側（ショートカット一覧ボタンなど） */
  actions?: ReactNode;
  /** 画面下部に固定ボタンがある画面は true（下に余白を取る） */
  withBottomBar?: boolean;
  children: ReactNode;
};

export default function Page({ title, back, actions, withBottomBar, children }: Props) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          {back ? (
            <Link to={back.to} className={styles.back} aria-label={`${back.label}に戻る`}>
              <span aria-hidden="true">‹</span> {back.label}
            </Link>
          ) : (
            <span />
          )}
          <div className={styles.actions}>{actions}</div>
        </div>
      </header>
      <main className={withBottomBar ? `${styles.main} ${styles.withBar}` : styles.main}>
        <h1 className={styles.title}>{title}</h1>
        {children}
      </main>
    </div>
  );
}
