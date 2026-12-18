import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import buttons from '../components/buttons.module.css';
import Notice, { StatList } from '../components/Notice';
import type { ShortcutItem } from '../components/ShortcutHelp';
import StudyFrame from '../components/StudyFrame';
import Toast from '../components/Toast';
import WordCard from '../components/WordCard';
import { remaining } from '../lib/counts';
import { isFinished, seekIndex, startLap, type LapMode, type LapState } from '../lib/lap';
import { useProgress } from '../lib/progress/ProgressContext';
import { clearLap, getShuffle, loadLap, saveLap } from '../lib/session';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { loadIndex, loadRing, ringLabel, useLoaded } from '../lib/words';
import type { LevelIndex, RingIndex, WordRef } from '../types';
import styles from './Study.module.css';

/** 「外しました［取り消す］」を出しておく時間 */
export const UNDO_MS = 5000;

const SHORTCUTS: ShortcutItem[] = [
  { keys: 'Space / Enter', action: '答え ⇔ 次へ' },
  { keys: 'X', action: '外す（答え表示中のみ）' },
  { keys: 'M', action: '「あやしい」印の切り替え' },
  { keys: 'P', action: '発音' },
  { keys: 'Esc', action: 'リング選択に戻る（途中位置は保存）' },
  { keys: '?', action: 'この一覧を開く・閉じる' },
];

export default function Study() {
  const { levelId = '', ring = '' } = useParams();
  const [params] = useSearchParams();
  const mode: LapMode = params.get('mode') === 'flagged' ? 'flagged' : 'all';
  const index = useLoaded(loadIndex());
  const { direction } = useProgress();
  const level = index.levels.find((l) => l.id === levelId);
  const ringInfo = level?.rings.find((r) => String(r.ring) === ring);
  if (!level) return <Navigate to="/" replace />;
  if (!ringInfo) return <Navigate to={`/levels/${level.id}`} replace />;
  return (
    <StudySession
      key={`${level.id}:${ringInfo.ring}:${mode}:${direction}`}
      level={level}
      ringInfo={ringInfo}
      mode={mode}
    />
  );
}

type Phase = 'prompt' | 'question' | 'answer';
type Session = { lap: LapState; phase: Phase };
type Undo = { wordId: string; wasFlagged: boolean; wasLapFlagged: boolean };

function StudySession({
  level,
  ringInfo,
  mode,
}: {
  level: LevelIndex;
  ringInfo: RingIndex;
  mode: LapMode;
}) {
  const levelId = level.id;
  const ringNo = ringInfo.ring;
  const data = useLoaded(loadRing(levelId, ringNo));
  const progress = useProgress();
  const { removedIds, flaggedIds } = progress;
  const navigate = useNavigate();
  const backTo = `/levels/${levelId}`;
  // 日→英モード（リング選択画面のスイッチ）。外した単語・あやしい印・途中位置は方向ごとに別々
  const { direction } = progress;
  const reverse = direction === 'ja-en';

  const wordsById = useMemo(() => new Map(data.words.map((w) => [w.id, w])), [data]);
  const isAvailable = (id: string) => wordsById.has(id) && !removedIds.has(id);

  const freshLap = (): LapState =>
    startLap(data.words, {
      removedIds,
      onlyIds: mode === 'flagged' ? flaggedIds : undefined,
      shuffle: getShuffle(),
    });

  // 途中から再開するときに出せる単語。「あやしいだけ」では、その後に印を外した単語は出さない
  const isResumable = (id: string) => isAvailable(id) && (mode !== 'flagged' || flaggedIds.has(id));

  const [session, setSession] = useState<Session>(() => {
    const saved = loadLap(levelId, ringNo, mode, direction);
    const fresh = freshLap();
    if (saved) {
      // 途中まで進んでいて、まだ出せる単語が残っていれば「続きから / 最初から」を選ぶ
      if (saved.index > 0 && seekIndex(saved, saved.index, isResumable) < saved.order.length) {
        return { lap: saved, phase: 'prompt' };
      }
      // 1語目のまま抜けた場合は、同じ周として同じ順番（シャッフル後の順番）を保つ
      const sameWords =
        saved.order.length === fresh.order.length &&
        new Set([...saved.order, ...fresh.order]).size === fresh.order.length;
      if (saved.index === 0 && sameWords) return { lap: saved, phase: 'question' };
    }
    return { lap: fresh, phase: 'question' };
  });
  const [undo, setUndo] = useState<Undo | null>(null);
  const { lap, phase } = session;

  // 途中位置と順番を端末に保存する。一周し終えたら消す
  useEffect(() => {
    if (isFinished(lap)) clearLap(levelId, ringNo, mode, direction);
    else saveLap(levelId, ringNo, mode, lap, direction);
  }, [lap, levelId, ringNo, mode, direction]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo]);

  const word = phase === 'prompt' ? undefined : wordsById.get(lap.order[lap.index] ?? '');
  const wordId = word?.id;

  // 次の単語へ進んだとき・画面を離れたときは読み上げを止める
  useEffect(() => stopSpeaking, [wordId]);
  const finished = phase !== 'prompt' && !word;
  const total = lap.order.length;
  const removedInRing = progress.removed.filter(
    (e) => e.levelId === levelId && e.ring === ringNo,
  ).length;
  const ringRemaining = remaining(ringInfo.count, removedInRing);
  const ref: WordRef | null = word ? { wordId: word.id, levelId, ring: ringNo } : null;
  const flagged = word ? flaggedIds.has(word.id) : false;
  const speakable = canSpeak();

  const primary = () => {
    if (phase === 'prompt') {
      const index = seekIndex(lap, lap.index, isResumable);
      setSession({ lap: { ...lap, index }, phase: 'question' });
    } else if (finished) {
      // 戻るボタンで終了画面に戻って新しい周が始まらないよう、履歴を置き換える
      navigate(backTo, { replace: true });
    } else if (phase === 'question') {
      setSession({ lap, phase: 'answer' });
    } else {
      const index = seekIndex(lap, lap.index + 1, isAvailable);
      setSession({ lap: { ...lap, index }, phase: 'question' });
    }
  };

  const restart = () => setSession({ lap: freshLap(), phase: 'question' });

  const removeCurrent = () => {
    if (phase !== 'answer' || !word || !ref) return;
    const id = word.id;
    setUndo({ wordId: id, wasFlagged: flagged, wasLapFlagged: lap.flagged.includes(id) });
    progress.remove(ref);
    setSession({
      lap: {
        ...lap,
        index: seekIndex(lap, lap.index + 1, isAvailable),
        removed: [...lap.removed, id],
        flagged: lap.flagged.filter((x) => x !== id),
      },
      phase: 'question',
    });
  };

  const undoRemove = () => {
    if (!undo) return;
    const id = undo.wordId;
    const index = lap.order.indexOf(id);
    progress.restore(id);
    if (undo.wasFlagged) progress.setFlag({ wordId: id, levelId, ring: ringNo }, true);
    setSession({
      lap: {
        ...lap,
        index: index >= 0 ? index : lap.index,
        removed: lap.removed.filter((x) => x !== id),
        flagged: undo.wasLapFlagged ? [...lap.flagged, id] : lap.flagged,
      },
      phase: 'answer',
    });
    setUndo(null);
  };

  const toggleFlag = () => {
    if (!word || !ref) return;
    const id = word.id;
    progress.setFlag(ref, !flagged);
    setSession({
      lap: {
        ...lap,
        flagged: flagged ? lap.flagged.filter((x) => x !== id) : [...lap.flagged, id],
      },
      phase,
    });
  };

  // 日→英モードでは、答えを見る前に読み上げると英単語が分かってしまうので、答えを開いてから使える
  const canSpeakNow = speakable && (!reverse || phase === 'answer');
  const speakWord = () => {
    if (word && canSpeakNow) speak(word.headword);
  };

  let body;
  if (phase === 'prompt') {
    body = (
      <Notice title="続きから始めますか？">
        <p>
          前回は {lap.index + 1} / {total} まで進みました。
        </p>
        <button type="button" className={`${buttons.ghost} ${styles.restart}`} onClick={restart}>
          最初から
        </button>
      </Notice>
    );
  } else if (word) {
    body = (
      <WordCard
        word={word}
        showAnswer={phase === 'answer'}
        flagged={flagged}
        onToggleFlag={toggleFlag}
        onSpeak={speakable ? speakWord : undefined}
        speakDisabled={!canSpeakNow}
        reverse={reverse}
        answerAction={
          <button type="button" className={buttons.away} onClick={removeCurrent}>
            外す
          </button>
        }
      />
    );
  } else if (total === 0 && mode === 'flagged' && ringRemaining > 0) {
    body = (
      <Notice title="あやしい単語はありません">
        <p>このリングには「あやしい」印の付いた単語がありません。</p>
      </Notice>
    );
  } else if (total === 0) {
    body = (
      <Notice title="このリングは完了です" tone="done">
        <p>すべての単語を外しました。</p>
      </Notice>
    );
  } else {
    body = (
      <Notice
        title={ringRemaining === 0 ? 'リング完了！' : '一周しました'}
        tone={ringRemaining === 0 ? 'done' : 'plain'}
      >
        {ringRemaining === 0 && <p>このリングの単語をすべて外しました。</p>}
        <StatList
          items={[
            { label: 'この周で外した', value: `${lap.removed.length}語` },
            { label: 'あやしい印を付けた', value: `${lap.flagged.length}語` },
            { label: 'このリングの残り', value: `${ringRemaining} / ${ringInfo.count}` },
          ]}
        />
      </Notice>
    );
  }

  return (
    <StudyFrame
      title={
        <>
          {level.name} / {ringLabel(ringInfo)}
          {reverse && <span className={styles.mode}>日→英</span>}
          {mode === 'flagged' && <span className={styles.mode}>あやしいだけ</span>}
        </>
      }
      back={{ to: backTo, label: 'リング選択' }}
      position={{ current: Math.min(lap.index + 1, total), total }}
      info={`このリングの残り ${ringRemaining} / ${ringInfo.count}`}
      primaryLabel={
        phase === 'prompt' ? '続きから' : phase === 'question' && word ? '答え' : '次へ'
      }
      onPrimary={primary}
      keymap={{
        x: removeCurrent,
        m: toggleFlag,
        p: speakWord,
        escape: () => navigate(backTo),
      }}
      shortcuts={SHORTCUTS}
      toast={
        undo && (
          <Toast action={{ label: '取り消す', onPress: undoRemove }}>
            「{wordsById.get(undo.wordId)?.headword}」を外しました
          </Toast>
        )
      }
    >
      {body}
    </StudyFrame>
  );
}
