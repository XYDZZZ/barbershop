'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { repository, THEME_STORAGE_KEY } from '@/lib/repository';
import type { ThemeMode, UserAccount } from '@/lib/types';
import {
  ToastViewport,
  type ToastItem,
  type ToastVariant,
} from './ToastViewport';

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
  showToast: (message: string, variant?: ToastVariant) => void;
}

const TOAST_DURATION_MS = 3500;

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

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [toastPaused, setToastPaused] = useState(false);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, delay = TOAST_DURATION_MS) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, delay);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = `toast_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);

      if (
        typeof document !== 'undefined' &&
        'ariaNotify' in document &&
        typeof (document as Document & { ariaNotify?: (msg: string) => void })
          .ariaNotify === 'function'
      ) {
        try {
          (
            document as Document & { ariaNotify: (msg: string) => void }
          ).ariaNotify(message);
        } catch {
          // ignore
        }
      }

      if (!toastPaused) {
        scheduleDismiss(id, TOAST_DURATION_MS);
      }
    },
    [toastPaused, scheduleDismiss]
  );

  // Pause/resume auto-dismiss when user hovers or focuses inside a toast
  useEffect(() => {
    if (toastPaused) {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    } else {
      toasts.forEach((toast) => {
        if (!timersRef.current.has(toast.id)) {
          scheduleDismiss(toast.id, TOAST_DURATION_MS);
        }
      });
    }
  }, [toastPaused, toasts, scheduleDismiss]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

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
        showToast,
      }}
    >
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={dismissToast}
        onPauseChange={setToastPaused}
      />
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
