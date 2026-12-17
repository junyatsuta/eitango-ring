import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import type { ReactNode } from 'react';
import { AuthContext } from '../lib/auth';

/** ログインしていないときはログイン画面を出す（サインアップは無効）。amplify モード専用。 */
export default function AuthGate({ children }: { children: ReactNode }) {
  return (
    <Authenticator hideSignUp>
      {({ signOut }) => (
        <AuthContext.Provider value={{ signOut: () => signOut?.() }}>
          {children}
        </AuthContext.Provider>
      )}
    </Authenticator>
  );
}
