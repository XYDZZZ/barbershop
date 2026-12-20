'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAppContext } from './AppContext';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useAppContext();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
      title={isDark ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors ${
        compact
          ? 'min-w-[40px] min-h-[40px] px-2 bg-[var(--bg-card)]'
          : 'min-h-[38px] px-2.5 text-xs font-medium w-full'
      }`}
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" aria-hidden="true" />
          {!compact ? <span>Terang</span> : null}
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" aria-hidden="true" />
          {!compact ? <span>Gelap</span> : null}
        </>
      )}
    </button>
  );
}
