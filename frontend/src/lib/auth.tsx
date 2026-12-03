// Keeps track of the signed-in user for the whole app: their login, their profile,
// and their photos. Screens call useAuth(); the root layout uses it to decide
// which screens to show.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import * as api from '@/lib/api';
import { loadPhotos, savePhotos } from '@/lib/photos';
import { clearToken, getToken, saveToken } from '@/lib/session';

type AuthContextValue = {
  /** True while we check for a saved login when the app starts. */
  isLoading: boolean;
  isSignedIn: boolean;
  /** null until the user has made a profile. */
  profile: api.Profile | null;
  photos: string[];
  /** Set if the profile couldn't be loaded (e.g. the phone is offline). */
  loadError: string | null;
  /** True once the user has a profile, a photo and a location: setup is done. */
  isSetUp: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reloadProfile: () => Promise<void>;
  setProfile: (profile: api.Profile) => void;
  setPhotos: (photos: string[]) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<api.Profile | null>(null);
  const [photos, setPhotosState] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function reloadProfile() {
    try {
      const loaded = await api.getMyProfile();
      setProfile(loaded);
      setPhotosState(loaded ? await loadPhotos(loaded.user_id) : []);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load your profile.');
    }
  }

  async function startSession(newToken: string) {
    api.setAuthToken(newToken);
    await reloadProfile();
    setToken(newToken);
  }

  // When the app opens, restore the login saved last time (if any).
  useEffect(() => {
    getToken()
      .then(async (saved) => {
        if (saved) await startSession(saved);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const value: AuthContextValue = {
    isLoading,
    isSignedIn: token !== null,
    profile,
    photos,
    loadError,
    isSetUp:
      profile !== null &&
      profile.has_location &&
      (photos.length > 0 || profile.photos.length > 0),

    signIn: async (email, password) => {
      const result = await api.signIn(email, password);
      await saveToken(result.token);
      await startSession(result.token);
    },
    signUp: async (email, password) => {
      const result = await api.signUp(email, password);
      await saveToken(result.token);
      await startSession(result.token);
    },
    signOut: async () => {
      await clearToken();
      api.setAuthToken(null);
      setToken(null);
      setProfile(null);
      setPhotosState([]);
      setLoadError(null);
    },
    reloadProfile,
    setProfile,
    setPhotos: async (newPhotos) => {
      setPhotosState(newPhotos);
      if (profile) await savePhotos(profile.user_id, newPhotos);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
