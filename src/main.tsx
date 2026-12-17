import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { createProgressStore } from './lib/progress';
import type { ProgressStore } from './lib/progress/ProgressStore';
import { ProgressProvider } from './lib/progress/ProgressContext';

const root = createRoot(document.getElementById('root')!);

function render(store: ProgressStore, Gate?: React.ComponentType<{ children: React.ReactNode }>) {
  const app = (
    <ProgressProvider store={store}>
      <App />
    </ProgressProvider>
  );
  root.render(
    <StrictMode>
      {/* 画面移動を transition にしない: 移動先のデータ取得中は前の画面で止めず「読み込み中」を出す */}
      <BrowserRouter useTransitions={false}>{Gate ? <Gate>{app}</Gate> : app}</BrowserRouter>
    </StrictMode>,
  );
}

if (import.meta.env.VITE_PROGRESS_STORE === 'amplify') {
  // amplify モード: aws-amplify はこのときだけ読み込む
  Promise.all([import('./lib/progress/amplifyClient'), import('./components/AuthGate')])
    .then(async ([{ createAmplifyStore }, { default: AuthGate }]) =>
      render(await createAmplifyStore(), AuthGate),
    )
    .catch((e: unknown) => {
      root.render(
        <p role="alert" style={{ padding: 16 }}>
          {e instanceof Error ? e.message : '起動に失敗しました。'}
        </p>,
      );
    });
} else {
  render(createProgressStore());
}
