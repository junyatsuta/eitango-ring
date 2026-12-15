import { useState, type ReactNode } from 'react';
import { useShortcuts, type ShortcutMap } from '../hooks/useShortcuts';
import BottomBar from './BottomBar';
import buttons from './buttons.module.css';
import Page from './Page';
import ShortcutHelp, { type ShortcutItem } from './ShortcutHelp';
import styles from './StudyFrame.module.css';

type Props = {
  title: ReactNode;
  back: { to: string; label: string };
  /** この周の進み具合（例: 12 / 57） */
  position?: { current: number; total: number };
  /** 進み具合の右に出す補足（例: このリングの残り 57 / 100） */
  info?: ReactNode;
  /** 画面下部に固定した主ボタン */
  primaryLabel: string;
  onPrimary: () => void;
  /** Space / Enter 以外のキー操作（キー名は小文字） */
  keymap: ShortcutMap;
  shortcuts: ShortcutItem[];
  toast?: ReactNode;
  children: ReactNode;
};

/** 学習画面と抜き打ちチェック画面の共通の枠（同じ操作感にする） */
export default function StudyFrame({
  title,
  back,
  position,
  info,
  primaryLabel,
  onPrimary,
  keymap,
  shortcuts,
  toast,
  children,
}: Props) {
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = () => setHelpOpen(false);

  useShortcuts(
    helpOpen
      ? { escape: closeHelp, '?': closeHelp }
      : { ...keymap, ' ': onPrimary, enter: onPrimary, '?': () => setHelpOpen(true) },
  );

  const ratio = position && position.total > 0 ? position.current / position.total : 0;

  return (
    <Page
      title={title}
      back={back}
      withBottomBar
      actions={
        <button
          type="button"
          className={`${buttons.icon} ${buttons.desktopOnly}`}
          aria-label="キーボード操作の一覧"
          onClick={() => setHelpOpen(true)}
        >
          ?
        </button>
      }
    >
      <div className={styles.statusLine}>
        <p className={styles.position} data-testid="position">
          {position && position.total > 0 ? `${position.current} / ${position.total}` : ' '}
        </p>
        <p className={styles.info}>{info}</p>
      </div>
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
      {children}
      {toast}
      <BottomBar label={primaryLabel} onPress={onPrimary} />
      <ShortcutHelp open={helpOpen} onClose={closeHelp} items={shortcuts} />
    </Page>
  );
}
