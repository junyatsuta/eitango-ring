import type { ReactNode } from 'react';
import type { Word } from '../types';
import AnswerView from './AnswerView';
import styles from './WordCard.module.css';

type Props = {
  word: Word;
  showAnswer: boolean;
  /** あやしい印が付いているか（undefined なら印の機能を出さない） */
  flagged?: boolean;
  onToggleFlag?: () => void;
  /** 発音（非対応ブラウザでは undefined にしてボタンを隠す） */
  onSpeak?: () => void;
  /** 答えの右上に置く操作（外す / 忘れてた）。「答え/次へ」から離すためここに置く */
  answerAction?: ReactNode;
};

export default function WordCard({
  word,
  showAnswer,
  flagged,
  onToggleFlag,
  onSpeak,
  answerAction,
}: Props) {
  const long = word.headword.length > 16;
  return (
    <article className={styles.card} aria-label="単語カード">
      <div className={styles.front}>
        <p className={long ? `${styles.headword} ${styles.long}` : styles.headword} lang="en">
          {flagged && (
            <span className={styles.flagMark} role="img" aria-label="あやしい印">
              ★
            </span>
          )}
          <span data-testid="headword" aria-live="polite">
            {word.headword}
          </span>
        </p>
        <div className={styles.tools}>
          {onToggleFlag && (
            <button
              type="button"
              className={flagged ? `${styles.tool} ${styles.toolOn}` : styles.tool}
              aria-pressed={flagged}
              onClick={onToggleFlag}
            >
              <span aria-hidden="true">{flagged ? '★' : '☆'}</span> あやしい
            </button>
          )}
          {onSpeak && (
            <button type="button" className={styles.tool} onClick={onSpeak}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path
                  d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"
                  fill="currentColor"
                />
              </svg>
              発音
            </button>
          )}
        </div>
      </div>
      {showAnswer && (
        <div className={styles.back} data-testid="answer">
          <div className={styles.backHead}>
            <span className={styles.backLabel}>答え</span>
            {answerAction}
          </div>
          <AnswerView word={word} />
        </div>
      )}
    </article>
  );
}
