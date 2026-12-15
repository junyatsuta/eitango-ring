import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import styles from './App.module.css';
import buttons from './components/buttons.module.css';
import { ErrorBoundary, ErrorMessage, Loading } from './components/Status';
import { useProgress } from './lib/progress/ProgressContext';
import { clearWordCache } from './lib/words';
import Flagged from './pages/Flagged';
import LevelList from './pages/LevelList';
import Removed from './pages/Removed';
import RingList from './pages/RingList';
import SpotCheck from './pages/SpotCheck';
import Study from './pages/Study';

export default function App() {
  const progress = useProgress();

  if (progress.status === 'loading') return <Loading />;
  if (progress.status === 'error') {
    return <ErrorMessage message="学習状態を読み込めませんでした。" onRetry={progress.reload} />;
  }

  return (
    <>
      {progress.saveError && (
        <div className={styles.saveError} role="alert">
          <span>{progress.saveError}</span>
          <button type="button" className={buttons.ghost} onClick={progress.clearSaveError}>
            閉じる
          </button>
        </div>
      )}
      <ErrorBoundary onRetry={clearWordCache}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<LevelList />} />
            <Route path="/levels/:levelId" element={<RingList />} />
            <Route path="/levels/:levelId/rings/:ring" element={<Study />} />
            <Route path="/check" element={<SpotCheck />} />
            <Route path="/removed" element={<Removed />} />
            <Route path="/flagged" element={<Flagged />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
