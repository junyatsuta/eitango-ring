import styles from './BottomBar.module.css';

type Props = {
  /** 状態に応じて「答え」⇔「次へ」などラベルだけを切り替える */
  label: string;
  onPress: () => void;
};

/**
 * 画面下部に固定した主ボタン（SPEC 3.3 の 7）。
 * 位置がずれないよう、どの状態でも同じ1つの button 要素を使い、ラベルだけを変える。
 */
export default function BottomBar({ label, onPress }: Props) {
  return (
    <div className={styles.bar} data-testid="bottom-bar">
      <div className={styles.inner}>
        <button type="button" className={styles.primary} data-testid="primary" onClick={onPress}>
          {label}
        </button>
      </div>
    </div>
  );
}
