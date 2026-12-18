import { useProgress } from '../lib/progress/ProgressContext';
import styles from '../pages/lists.module.css';

/** 日→英モードの切り替え。外した単語・あやしい印は方向ごとに別々なので、残り数なども切り替わる */
export default function DirectionSwitch() {
  const progress = useProgress();
  const reverse = progress.direction === 'ja-en';
  return (
    <div className={styles.switchRow}>
      <span id="reverse-label">
        日→英モード
        <span className={styles.switchHint}>
          意味を見て英単語を思い出します（外した単語・あやしい印は英→日と別々）
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={reverse}
        aria-labelledby="reverse-label"
        className={styles.switch}
        onClick={() => progress.setDirection(reverse ? 'en-ja' : 'ja-en')}
      >
        <span className={styles.knob} />
        <span className={styles.switchText}>{reverse ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
}
