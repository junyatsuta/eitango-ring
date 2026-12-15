import styles from './Meter.module.css';

/** 「残り n / 全部」と進捗バー（外した割合） */
export default function Meter({ left, total }: { left: number; total: number }) {
  const done = total > 0 ? (total - left) / total : 0;
  return (
    <div className={styles.meter}>
      <p className={styles.text}>
        残り <strong>{left}</strong> / {total}
      </p>
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${Math.round(done * 100)}%` }} />
      </div>
    </div>
  );
}
