import { useMemo, useState } from 'react';
import EntryList from '../components/EntryList';
import Page from '../components/Page';
import { useProgress } from '../lib/progress/ProgressContext';
import { loadIndex, loadWordMap, useLoaded } from '../lib/words';

/** あやしい単語一覧（印を付けた日時の新しい順） */
export default function Flagged() {
  const progress = useProgress();
  const index = useLoaded(loadIndex());
  const [initial] = useState(progress.flagged);
  const wordMap = useLoaded(loadWordMap(initial));
  const entries = useMemo(
    () => [...progress.flagged].sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt)),
    [progress.flagged],
  );

  return (
    <Page
      title={progress.direction === 'ja-en' ? 'あやしい単語一覧（日→英）' : 'あやしい単語一覧'}
      back={{ to: '/', label: 'トップ' }}
    >
      <EntryList
        entries={entries}
        index={index}
        wordMap={wordMap}
        meta={() => null}
        action={{
          label: '印を外す',
          onPress: (e) =>
            progress.setFlag({ wordId: e.wordId, levelId: e.levelId, ring: e.ring }, false),
        }}
        emptyText="「あやしい」印の付いた単語はありません。学習画面で「あやしい」を押すと、ここに並びます。"
      />
    </Page>
  );
}
