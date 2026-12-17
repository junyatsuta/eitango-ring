import { useState, type ReactNode } from 'react';
import styles from '../pages/lists.module.css';
import { ringLabel } from '../lib/words';
import type { DataIndex, Word, WordRef } from '../types';
import AnswerView from './AnswerView';
import buttons from './buttons.module.css';

const PAGE_SIZE = 100;

type Props<T extends WordRef> = {
  /** 表示順に並べ済みの記録 */
  entries: readonly T[];
  index: DataIndex;
  wordMap: ReadonlyMap<string, Word>;
  /** レベル・リング名の後ろに出す補足（次回チェック日など） */
  meta: (entry: T) => ReactNode;
  action: { label: string; onPress: (entry: T) => void };
  emptyText: string;
};

/** 外れた単語一覧・あやしい単語一覧の共通部分（レベル・リングで絞り込み、タップで答え表示） */
export default function EntryList<T extends WordRef>({
  entries,
  index,
  wordMap,
  meta,
  action,
  emptyText,
}: Props<T>) {
  const [groupId, setGroupId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [ring, setRing] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);

  if (entries.length === 0) return <p className={styles.empty}>{emptyText}</p>;

  const levelsWithEntries = index.levels.filter((l) => entries.some((e) => e.levelId === l.id));
  const groups = index.groups.filter((g) => levelsWithEntries.some((l) => l.group === g.id));
  const levels = levelsWithEntries.filter((l) => groupId === '' || l.group === groupId);
  const level = index.levels.find((l) => l.id === levelId);
  const ringNumbers = [
    ...new Set(entries.filter((e) => e.levelId === levelId).map((e) => e.ring)),
  ].sort((a, b) => a - b);
  const nameOfRing = (lv: string, no: number) => {
    const info = index.levels.find((l) => l.id === lv)?.rings.find((r) => r.ring === no);
    return info ? ringLabel(info) : `リング${no}`;
  };

  const groupOfLevel = (id: string) => index.levels.find((l) => l.id === id)?.group;
  const filtered = entries.filter(
    (e) =>
      (groupId === '' || groupOfLevel(e.levelId) === groupId) &&
      (levelId === '' || e.levelId === levelId) &&
      (ring === '' || String(e.ring) === ring),
  );
  const shown = filtered.slice(0, limit);

  return (
    <>
      <div className={styles.filters}>
        <label>
          グループ
          <select
            value={groupId}
            onChange={(e) => {
              setGroupId(e.target.value);
              setLevelId('');
              setRing('');
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">すべてのグループ</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          レベル
          <select
            value={levelId}
            onChange={(e) => {
              setLevelId(e.target.value);
              setRing('');
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">すべてのレベル</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          リング
          <select
            value={ring}
            disabled={!level}
            onChange={(e) => {
              setRing(e.target.value);
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">すべてのリング</option>
            {ringNumbers.map((no) => (
              <option key={no} value={no}>
                {nameOfRing(levelId, no)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={styles.resultCount}>{filtered.length}語</p>
      {filtered.length === 0 && <p className={styles.empty}>この条件の単語はありません。</p>}
      <ul className={styles.list}>
        {shown.map((entry) => {
          const word = wordMap.get(entry.wordId);
          const open = openId === entry.wordId;
          const levelName = index.levels.find((l) => l.id === entry.levelId)?.name ?? entry.levelId;
          return (
            <li key={entry.wordId} className={styles.entry}>
              <div className={styles.entryHead}>
                <button
                  type="button"
                  className={styles.entryToggle}
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : entry.wordId)}
                >
                  <span className={styles.entryWord} lang="en">
                    {word?.headword ?? entry.wordId}
                  </span>
                  <span className={styles.entryMeta}>
                    {levelName}・{nameOfRing(entry.levelId, entry.ring)}
                    {meta(entry)}
                  </span>
                </button>
                <button
                  type="button"
                  className={buttons.ghost}
                  aria-label={`${word?.headword ?? entry.wordId} を${action.label}`}
                  onClick={() => action.onPress(entry)}
                >
                  {action.label}
                </button>
              </div>
              {open && (
                <div className={styles.entryBody}>
                  {word ? (
                    <AnswerView word={word} />
                  ) : (
                    <p className={styles.muted}>この単語のデータが見つかりません。</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {filtered.length > limit && (
        <div className={styles.more}>
          <button
            type="button"
            className={buttons.ghost}
            onClick={() => setLimit(limit + PAGE_SIZE)}
          >
            もっと見る（残り {filtered.length - limit}語）
          </button>
        </div>
      )}
    </>
  );
}
