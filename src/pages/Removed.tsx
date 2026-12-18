import { useMemo, useState } from 'react';
import EntryList from '../components/EntryList';
import Page from '../components/Page';
import { formatDate } from '../lib/format';
import { useProgress } from '../lib/progress/ProgressContext';
import { loadIndex, loadWordMap, useLoaded } from '../lib/words';

/** 外れた単語一覧（外した日時の新しい順）。「戻す」で元のリングの元の位置に戻る */
export default function Removed() {
  const progress = useProgress();
  const index = useLoaded(loadIndex());
  // 画面を開いた時点の記録に必要なリングをまとめて取得する（この画面では記録は減るだけ）
  const [initial] = useState(progress.removed);
  const wordMap = useLoaded(loadWordMap(initial));
  const entries = useMemo(
    () => [...progress.removed].sort((a, b) => b.removedAt.localeCompare(a.removedAt)),
    [progress.removed],
  );

  return (
    <Page
      title={progress.direction === 'ja-en' ? '外れた単語一覧（日→英）' : '外れた単語一覧'}
      back={{ to: '/', label: 'トップ' }}
    >
      <EntryList
        entries={entries}
        index={index}
        wordMap={wordMap}
        meta={(e) => (
          <>
            <br />
            {formatDate(e.removedAt)} に外した・
            {e.nextCheckAt ? `次回チェック ${formatDate(e.nextCheckAt)}` : '完全に覚えた'}
          </>
        )}
        action={{ label: '戻す', onPress: (e) => progress.restore(e.wordId) }}
        emptyText="外した単語はまだありません。学習画面で答えを見て「外す」を押すと、ここに並びます。"
      />
    </Page>
  );
}
