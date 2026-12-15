import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Page.module.css';

type Props = {
  title: ReactNode;
  /** 戻るリンク（トップでは省略） */
  back?: { to: string; label: string };
  /** ヘッダー右側（ショートカット一覧ボタンなど） */
  actions?: ReactNode;
  /**
   * 画面下部に固定する領域（学習画面の主ボタン）。
   * 指定すると画面全体はスクロールさせず、中身だけをスクロールさせる。
   * （スマホのアドレスバーの伸縮で、ボタンの位置が動かないようにするため）
   */
  footer?: ReactNode;
  children: ReactNode;
};

export default function Page({ title, back, actions, footer, children }: Props) {
  const main = (
    <main className={footer ? `${styles.main} ${styles.withBar}` : styles.main}>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </main>
  );
  return (
    <div className={footer ? `${styles.page} ${styles.fixed}` : styles.page}>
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
      {footer ? (
        <>
          <div className={styles.scroll}>{main}</div>
          {footer}
        </>
      ) : (
        main
      )}
    </div>
  );
}
