'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { repository, THEME_STORAGE_KEY } from '@/lib/repository';
import type { ThemeMode, UserAccount } from '@/lib/types';

interface AppContextValue {
  user: UserAccount | null;
  authLoading: boolean;
  theme: ThemeMode;
  dataRevision: number;
  quickCutOpen: boolean;
  openQuickCut: () => void;
  closeQuickCut: () => void;
  toggleTheme: () => Promise<void>;
  refreshSession: () => Promise<UserAccount | null>;
  logout: () => Promise<void>;
  notifyDataChanged: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode);
  }
  document.documentElement.dataset.theme = mode;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [dataRevision, setDataRevision] = useState(0);
  const [quickCutOpen, setQuickCutOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const current = await repository.getSessionUser();
      setUser(current);
      setDataRevision((prev) => prev + 1);
      return current;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      const [sessionUser, savedTheme] = await Promise.all([
        repository.getSessionUser(),
        repository.getThemePreference(),
      ]);
      if (!mounted) return;
      setUser(sessionUser);
      setTheme(savedTheme);
      applyThemeToDom(savedTheme);
      setAuthLoading(false);
    }
    init();

    // Register lightweight PWA service worker in production
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextTheme: ThemeMode = e.newValue === 'light' ? 'light' : 'dark';
        setTheme(nextTheme);
        applyThemeToDom(nextTheme);
      } else {
        setDataRevision((prev) => prev + 1);
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      mounted = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyThemeToDom(next);
    await repository.setThemePreference(next);
  }, [theme]);

  const logout = useCallback(async () => {
    await repository.logout();
    setUser(null);
    setQuickCutOpen(false);
  }, []);

  const notifyDataChanged = useCallback(() => {
    setDataRevision((prev) => prev + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        theme,
        dataRevision,
        quickCutOpen,
        openQuickCut: () => setQuickCutOpen(true),
        closeQuickCut: () => setQuickCutOpen(false),
        toggleTheme,
        refreshSession,
        logout,
        notifyDataChanged,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
