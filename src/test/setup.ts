import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { clearWordCache } from '../lib/words';

afterEach(() => {
  cleanup();
  clearWordCache();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  // node 環境のテスト（scripts/）には window が無い
  if (typeof window !== 'undefined') window.localStorage.clear();
});
