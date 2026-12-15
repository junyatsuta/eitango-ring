/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 学習状態の保存先: local（既定）| amplify */
  readonly VITE_PROGRESS_STORE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
