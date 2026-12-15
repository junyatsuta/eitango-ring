import type { ReactNode } from 'react';
import styles from './Notice.module.css';

/** 終了・完了・再開の確認など、カードの代わりに出す案内 */
export default function Notice({
  title,
  tone = 'plain',
  children,
}: {
  title: string;
  tone?: 'plain' | 'done';
  children?: ReactNode;
}) {
  return (
    <section className={tone === 'done' ? `${styles.notice} ${styles.done}` : styles.notice}>
      <h2 className={styles.title}>{title}</h2>
      {children}
    </section>
  );
}

export function StatList({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className={styles.stats}>
      {items.map((item) => (
        <div key={item.label} className={styles.stat}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
