import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { createProgressStore } from './lib/progress';
import { ProgressProvider } from './lib/progress/ProgressContext';

const store = createProgressStore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 画面移動を transition にしない: 移動先のデータ取得中は前の画面で止めず「読み込み中」を出す */}
    <BrowserRouter useTransitions={false}>
      <ProgressProvider store={store}>
        <App />
      </ProgressProvider>
    </BrowserRouter>
  </StrictMode>,
);
