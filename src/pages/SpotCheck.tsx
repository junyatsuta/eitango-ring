import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import buttons from '../components/buttons.module.css';
import Notice, { StatList } from '../components/Notice';
import type { ShortcutItem } from '../components/ShortcutHelp';
import StudyFrame from '../components/StudyFrame';
import WordCard from '../components/WordCard';
import { useProgress } from '../lib/progress/ProgressContext';
import { MAX_CHECK_BATCH, dueEntries } from '../lib/progress/schedule';
import { getReverse } from '../lib/session';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { loadIndex, loadWordMap, ringLabel, useLoaded } from '../lib/words';

const SHORTCUTS: ShortcutItem[] = [
  { keys: 'Space / Enter', action: '答え → 覚えてた' },
  { keys: 'R', action: '忘れてた（リングに戻す）' },
  { keys: 'P', action: '発音' },
  { keys: 'Esc', action: 'トップに戻る' },
  { keys: '?', action: 'この一覧を開く・閉じる' },
];

/** 「答え」の二度押しで、答えを見ないまま「覚えてた」が記録されないようにする待ち時間 */
export const CONFIRM_GUARD_MS = 400;

type State = { index: number; phase: 'question' | 'answer'; remembered: number; forgotten: number };

/** 抜き打ちチェック（SPEC 3.3.2）。外した単語を 7日 / 30日 / 90日後に再確認する */
export default function SpotCheck() {
  const progress = useProgress();
  const navigate = useNavigate();
  // 開いた時点で期限が来ている単語を、最大20語まで出題する
  const [batch] = useState(() =>
    dueEntries(progress.removed, progress.now()).slice(0, MAX_CHECK_BATCH),
  );
  const index = useLoaded(loadIndex());
  const wordMap = useLoaded(loadWordMap(batch));
  const items = useMemo(() => batch.filter((e) => wordMap.has(e.wordId)), [batch, wordMap]);
  const [state, setState] = useState<State>({
    index: 0,
    phase: 'question',
    remembered: 0,
    forgotten: 0,
  });

  const entry = items[state.index];
  const word = entry ? wordMap.get(entry.wordId) : undefined;
  const level = entry ? index.levels.find((l) => l.id === entry.levelId) : undefined;
  const ringInfo = entry ? level?.rings.find((r) => r.ring === entry.ring) : undefined;
  const [reverse] = useState(getReverse);
  const speakable = canSpeak();
  // 日→英モードでは、答えを開くまで発音できない（英単語が分かってしまうため）
  const canSpeakNow = speakable && (!reverse || state.phase === 'answer');
  const answerShownAt = useRef(0);
  const wordId = word?.id;

  useEffect(() => stopSpeaking, [wordId]);

  const answer = (remembered: boolean) => {
    if (!entry || state.phase !== 'answer') return;
    progress.recordCheck(entry.wordId, remembered);
    setState({
      index: state.index + 1,
      phase: 'question',
      remembered: state.remembered + (remembered ? 1 : 0),
      forgotten: state.forgotten + (remembered ? 0 : 1),
    });
  };

  const primary = () => {
    if (!entry) navigate('/', { replace: true });
    else if (state.phase === 'question') {
      answerShownAt.current = Date.now();
      setState({ ...state, phase: 'answer' });
    } else if (Date.now() - answerShownAt.current >= CONFIRM_GUARD_MS) {
      answer(true);
    }
  };

  const speakWord = () => {
    if (word && canSpeakNow) speak(word.headword);
  };

  let body;
  if (entry && word) {
    body = (
      <WordCard
        word={word}
        showAnswer={state.phase === 'answer'}
        onSpeak={speakable ? speakWord : undefined}
        speakDisabled={!canSpeakNow}
        reverse={reverse}
        answerAction={
          <button type="button" className={buttons.away} onClick={() => answer(false)}>
            忘れてた（戻す）
          </button>
        }
      />
    );
  } else if (items.length === 0) {
    body = (
      <Notice title="いまチェックする単語はありません">
        <p>外した単語は、7日後・30日後・90日後にここで確認します。</p>
      </Notice>
    );
  } else {
    const rest = dueEntries(progress.removed, progress.now()).length;
    body = (
      <Notice title="チェック終了">
        <StatList
          items={[
            { label: '覚えてた', value: `${state.remembered}語` },
            { label: '忘れてた（リングに戻した）', value: `${state.forgotten}語` },
          ]}
        />
        {rest > 0 && (
          <p style={{ marginTop: 16 }}>チェック待ちの単語が、あと {rest}語 あります。</p>
        )}
      </Notice>
    );
  }

  return (
    <StudyFrame
      title="抜き打ちチェック"
      back={{ to: '/', label: 'トップ' }}
      position={{ current: Math.min(state.index + 1, items.length), total: items.length }}
      info={
        entry && level
          ? `${level.name} / ${ringInfo ? ringLabel(ringInfo) : `リング${entry.ring}`}・${entry.checkStage + 1}回目`
          : undefined
      }
      primaryLabel={!entry ? '次へ' : state.phase === 'question' ? '答え' : '覚えてた'}
      onPrimary={primary}
      keymap={{ r: () => answer(false), p: speakWord, escape: () => navigate('/') }}
      shortcuts={SHORTCUTS}
    >
      {body}
    </StudyFrame>
  );
}
