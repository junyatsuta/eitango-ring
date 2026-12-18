import type { Word } from '../types';
import styles from './AnswerView.module.css';

/** 答えの中身: 発音記号、語義（品詞・意味・例文・和訳）、補足 */
export default function AnswerView({
  word,
  compact = false,
  hideIpa = false,
  reverse = false,
}: {
  word: Word;
  compact?: boolean;
  /** 発音記号をカード側（「答え」の行）に出すときは true */
  hideIpa?: boolean;
  /** 日→英モード: 意味は表側で見せているので、品詞・例文・和訳だけを出す */
  reverse?: boolean;
}) {
  return (
    <div className={compact ? `${styles.answer} ${styles.compact}` : styles.answer}>
      {word.ipa && !hideIpa && (
        <p className={styles.ipa} lang="en" aria-label={`発音記号 ${word.ipa}`}>
          {word.ipa}
        </p>
      )}
      <ol className={styles.senses}>
        {word.senses.map((sense, i) => (
          <li key={i} className={styles.sense}>
            {!reverse && (
              <p className={styles.meaning}>
                <span className={styles.pos}>{sense.pos}</span>
                {sense.meaning}
              </p>
            )}
            <p className={styles.example} lang="en">
              {sense.example}
            </p>
            <p className={styles.exampleJa}>{sense.exampleJa}</p>
          </li>
        ))}
      </ol>
      {word.note && <p className={styles.note}>{word.note}</p>}
    </div>
  );
}
