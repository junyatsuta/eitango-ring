import { Component, type ReactNode } from 'react';
import buttons from './buttons.module.css';
import styles from './Status.module.css';

export function Loading() {
  return (
    <p className={styles.status} role="status">
      読み込み中…
    </p>
  );
}

export function ErrorMessage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={styles.status} role="alert">
      <p>{message}</p>
      <button type="button" className={buttons.ghost} onClick={onRetry}>
        もう一度読み込む
      </button>
    </div>
  );
}

type BoundaryProps = { onRetry: () => void; children: ReactNode };

/** 単語データの取得失敗などを受け止める */
export class ErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorMessage
        message="データを読み込めませんでした。通信状態を確認してください。"
        onRetry={() => {
          this.props.onRetry();
          this.setState({ failed: false });
        }}
      />
    );
  }
}
