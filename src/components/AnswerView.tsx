import type { Word } from '../types';
import styles from './AnswerView.module.css';

/** 答えの中身: 発音記号、語義（品詞・意味・例文・和訳）、補足 */
export default function AnswerView({ word }: { word: Word }) {
  return (
    <div className={styles.answer}>
      {word.ipa && (
        <p className={styles.ipa} lang="en" aria-label={`発音記号 ${word.ipa}`}>
          {word.ipa}
        </p>
      )}
      <ol className={styles.senses}>
        {word.senses.map((sense, i) => (
          <li key={i} className={styles.sense}>
            <p className={styles.meaning}>
              <span className={styles.pos}>{sense.pos}</span>
              {sense.meaning}
            </p>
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
