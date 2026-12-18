import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Meter from '../components/Meter';
import Page from '../components/Page';
import { countRefs, remaining, ringKey } from '../lib/counts';
import { useProgress } from '../lib/progress/ProgressContext';
import { getReverse, getShuffle, loadLap, setReverse, setShuffle } from '../lib/session';
import { loadIndex, ringLabel, useLoaded } from '../lib/words';
import styles from './lists.module.css';

/** リング選択画面 */
export default function RingList() {
  const { levelId = '' } = useParams();
  const index = useLoaded(loadIndex());
  const progress = useProgress();
  const [shuffle, setShuffleState] = useState(getShuffle);
  const [reverse, setReverseState] = useState(getReverse);
  // 途中まで進んでいるリング（端末ごとの保存）。画面を開いた時点の状態を見る
  const [inProgress] = useState(() => {
    const level = index.levels.find((l) => l.id === levelId);
    return new Set(
      (level?.rings ?? [])
        .filter((r) => (loadLap(levelId, r.ring, 'all')?.index ?? 0) > 0)
        .map((r) => r.ring),
    );
  });

  const level = index.levels.find((l) => l.id === levelId);
  if (!level) return <Navigate to="/" replace />;

  const removedCounts = countRefs(progress.removed);
  const flaggedCounts = countRefs(progress.flagged);
  const levelLeft = remaining(level.totalWords, removedCounts.byLevel.get(level.id));

  const toggleShuffle = () => {
    setShuffle(!shuffle);
    setShuffleState(!shuffle);
  };

  const toggleReverse = () => {
    setReverse(!reverse);
    setReverseState(!reverse);
  };

  return (
    <Page title={level.name} back={{ to: '/', label: 'レベル選択' }}>
      <div className={styles.levelSummary}>
        <Meter left={levelLeft} total={level.totalWords} />
      </div>
      <div className={styles.switchRow}>
        <span id="shuffle-label">
          シャッフル
          <span className={styles.switchHint}>周の開始時に順番を並べ替えます</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={shuffle}
          aria-labelledby="shuffle-label"
          className={styles.switch}
          onClick={toggleShuffle}
        >
          <span className={styles.knob} />
          <span className={styles.switchText}>{shuffle ? 'ON' : 'OFF'}</span>
        </button>
      </div>
      <div className={styles.switchRow}>
        <span id="reverse-label">
          日→英モード
          <span className={styles.switchHint}>意味を見て英単語を思い出します</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={reverse}
          aria-labelledby="reverse-label"
          className={styles.switch}
          onClick={toggleReverse}
        >
          <span className={styles.knob} />
          <span className={styles.switchText}>{reverse ? 'ON' : 'OFF'}</span>
        </button>
      </div>
      {level.rings.length === 0 ? (
        <p className={styles.empty}>このレベルの単語データは準備中です。</p>
      ) : (
        <ol className={styles.list}>
          {level.rings.map((ring) => {
            const key = ringKey(level.id, ring.ring);
            const left = remaining(ring.count, removedCounts.byRing.get(key));
            const flagged = flaggedCounts.byRing.get(key) ?? 0;
            const to = `/levels/${level.id}/rings/${ring.ring}`;
            return (
              <li key={ring.ring} className={styles.ringItem}>
                <Link to={to} className={styles.row}>
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>
                      {ringLabel(ring)}
                      {left === 0 && <span className={styles.doneBadge}>完了</span>}
                      {left > 0 && inProgress.has(ring.ring) && (
                        <span className={styles.badge}>途中</span>
                      )}
                    </span>
                    <Meter left={left} total={ring.count} />
                  </span>
                </Link>
                {flagged > 0 && (
                  <div className={styles.flagRow}>
                    <span className={styles.flagCount}>★ あやしい {flagged}語</span>
                    <Link to={`${to}?mode=flagged`} className={styles.flagLink}>
                      あやしいだけで回す
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Page>
  );
}
