import { Link } from 'react-router-dom';
import Meter from '../components/Meter';
import Page from '../components/Page';
import { countRefs, remaining } from '../lib/counts';
import { useProgress } from '../lib/progress/ProgressContext';
import { dueEntries } from '../lib/progress/schedule';
import { loadIndex, useLoaded } from '../lib/words';
import styles from './lists.module.css';

/** レベル選択画面（トップ） */
export default function LevelList() {
  const index = useLoaded(loadIndex());
  const progress = useProgress();
  const removedCounts = countRefs(progress.removed);
  const due = dueEntries(progress.removed, progress.now()).length;

  return (
    <Page title="英単語リング">
      {due > 0 && (
        <Link to="/check" className={styles.checkBanner}>
          <span>
            抜き打ちチェック <strong>{due}語</strong>
          </span>
          <span className={styles.bannerHint}>外した単語を覚えているか確認する ›</span>
        </Link>
      )}
      <nav className={styles.shortcuts} aria-label="単語の一覧">
        <Link to="/removed" className={styles.shortcut}>
          外れた単語一覧 <span className={styles.count}>{progress.removed.length}語</span>
        </Link>
        <Link to="/flagged" className={styles.shortcut}>
          あやしい単語一覧 <span className={styles.count}>{progress.flagged.length}語</span>
        </Link>
      </nav>
      <h2 className={styles.sectionTitle}>レベル</h2>
      <ol className={styles.list}>
        {index.levels.map((level) => {
          const left = remaining(level.totalWords, removedCounts.byLevel.get(level.id));
          const content = (
            <>
              <span className={styles.order} aria-hidden="true">
                {level.order}
              </span>
              <span className={styles.rowMain}>
                <span className={styles.rowTitle}>{level.name}</span>
                {level.totalWords > 0 ? (
                  <Meter left={left} total={level.totalWords} />
                ) : (
                  <span className={styles.muted}>準備中</span>
                )}
              </span>
            </>
          );
          return (
            <li key={level.id}>
              {level.totalWords > 0 ? (
                <Link to={`/levels/${level.id}`} className={styles.row}>
                  {content}
                </Link>
              ) : (
                <div className={`${styles.row} ${styles.rowDisabled}`}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </Page>
  );
}
