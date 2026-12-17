import { createContext, useContext } from 'react';

/** ログイン中だけ入る。local モードでは null（ログアウトボタンを出さない） */
export type AuthValue = { signOut: () => void };

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue | null {
  return useContext(AuthContext);
}
