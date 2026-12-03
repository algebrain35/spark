// Keeps track of whether the user is signed in, for the whole app.
// Screens call useAuth() to sign in, sign up or sign out; the root layout
// uses it to decide which screens to show.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import * as api from '@/lib/api';
import { clearToken, getToken, saveToken } from '@/lib/session';

type AuthContextValue = {
  /** True while we check for a saved login when the app starts. */
  isLoading: boolean;
  isSignedIn: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  // When the app opens, restore the login saved last time (if any).
  useEffect(() => {
    getToken()
      .then(setToken)
      .finally(() => setIsLoading(false));
  }, []);

  async function startSession(newToken: string) {
    await saveToken(newToken);
    setToken(newToken);
  }

  const value: AuthContextValue = {
    isLoading,
    isSignedIn: token !== null,
    signIn: async (email, password) => {
      const result = await api.signIn(email, password);
      await startSession(result.token);
    },
    signUp: async (email, password) => {
      const result = await api.signUp(email, password);
      await startSession(result.token);
    },
    signOut: async () => {
      await clearToken();
      setToken(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
