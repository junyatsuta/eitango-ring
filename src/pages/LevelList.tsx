import { Link } from 'react-router-dom';
import DirectionSwitch from '../components/DirectionSwitch';
import Meter from '../components/Meter';
import Page from '../components/Page';
import buttons from '../components/buttons.module.css';
import { useAuth } from '../lib/auth';
import { countRefs, remaining } from '../lib/counts';
import { useProgress } from '../lib/progress/ProgressContext';
import { dueEntries } from '../lib/progress/schedule';
import { loadIndex, useLoaded } from '../lib/words';
import styles from './lists.module.css';

/** レベル選択画面（トップ） */
export default function LevelList() {
  const index = useLoaded(loadIndex());
  const progress = useProgress();
  const auth = useAuth();
  const removedCounts = countRefs(progress.removed);
  const due = dueEntries(progress.removed, progress.now()).length;

  return (
    <Page
      title="英単語リング"
      actions={
        auth && (
          <button type="button" className={buttons.ghost} onClick={auth.signOut}>
            ログアウト
          </button>
        )
      }
    >
      {/* 外した単語・あやしい印は方向ごとに別々。下の数はいま選んでいる方向の分 */}
      <DirectionSwitch />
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
      <p className={styles.orderNote}>
        丸の数字は<strong>オススメの学習順</strong>
        です。1から順に進めると、前のレベルで覚えた単語と重ならずに学べます。
      </p>
      {index.groups.map((group) => {
        const levels = index.levels.filter((l) => l.group === group.id);
        if (levels.length === 0) return null;
        const total = levels.reduce((sum, l) => sum + l.totalWords, 0);
        const left = levels.reduce(
          (sum, l) => sum + remaining(l.totalWords, removedCounts.byLevel.get(l.id)),
          0,
        );
        return (
          <section key={group.id} aria-labelledby={`group-${group.id}`}>
            <div className={styles.groupHead}>
              <h2 id={`group-${group.id}`} className={styles.sectionTitle}>
                {group.name}
              </h2>
              {total > 0 && (
                <span className={styles.groupCount}>
                  残り <strong>{left}</strong> / {total}
                </span>
              )}
            </div>
            <ul className={styles.list}>
              {levels.map((level) => {
                const levelLeft = remaining(level.totalWords, removedCounts.byLevel.get(level.id));
                const content = (
                  <>
                    <span
                      className={styles.order}
                      role="img"
                      aria-label={`オススメ順 ${level.order}番`}
                    >
                      {level.order}
                    </span>
                    <span className={styles.rowMain}>
                      <span className={styles.rowTitle}>{level.name}</span>
                      {level.totalWords > 0 ? (
                        <Meter left={levelLeft} total={level.totalWords} />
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
            </ul>
          </section>
        );
      })}
    </Page>
  );
}
