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
  /** 発音ボタンを出したまま押せなくする（日→英モードで答えを開く前。ボタンの位置を動かさないため） */
  speakDisabled?: boolean;
  /** 日→英モード: 表側に意味を出し、答えで英単語を見せる */
  reverse?: boolean;
  /** 答えの右上に置く操作（外す / 忘れてた）。「答え/次へ」から離すためここに置く */
  answerAction?: ReactNode;
};

export default function WordCard({
  word,
  showAnswer,
  flagged,
  onToggleFlag,
  onSpeak,
  speakDisabled = false,
  reverse = false,
  answerAction,
}: Props) {
  const long = word.headword.length > 16;
  // 意味が複数ある語の答えは縦に長くなるので、スマホでは表側と答えを詰めて表示する（CSS のメディアクエリで適用）
  const compact = showAnswer && word.senses.length > 1;
  // 詰めた表示では発音記号を「答え」の行に置く。日→英モードは英単語の下に出すので移さない
  const ipaInHead = compact && !reverse && Boolean(word.ipa);
  return (
    <article
      className={compact ? `${styles.card} ${styles.compact}` : styles.card}
      aria-label="単語カード"
      data-compact={compact || undefined}
    >
      <div className={styles.front}>
        {reverse ? (
          <ul className={styles.meanings} aria-label="意味">
            {flagged && (
              <li className={styles.flagLine}>
                <span className={styles.flagMark} role="img" aria-label="あやしい印">
                  ★
                </span>
              </li>
            )}
            {word.senses.map((sense, i) => (
              <li key={i} className={styles.meaningItem}>
                <span className={styles.pos}>{sense.pos}</span>
                {sense.meaning}
              </li>
            ))}
          </ul>
        ) : (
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
        )}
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
            <button
              type="button"
              className={styles.tool}
              onClick={onSpeak}
              disabled={speakDisabled}
            >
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
            {ipaInHead ? (
              // 詰めた表示: 「答え」の行に発音記号を置いて1行減らす（「答え」は読み上げ用に残す）
              <span className={styles.backIpa} lang="en">
                <span className={styles.visuallyHidden}>答え </span>
                <span aria-label={`発音記号 ${word.ipa}`}>{word.ipa}</span>
              </span>
            ) : (
              <span className={styles.backLabel}>答え</span>
            )}
            {answerAction}
          </div>
          {reverse && (
            <p
              className={long ? `${styles.revHeadword} ${styles.long}` : styles.revHeadword}
              lang="en"
            >
              <span data-testid="headword" aria-live="polite">
                {word.headword}
              </span>
            </p>
          )}
          <AnswerView word={word} compact={compact} hideIpa={ipaInHead} reverse={reverse} />
        </div>
      )}
    </article>
  );
}
