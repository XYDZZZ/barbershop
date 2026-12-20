'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { repository } from '@/lib/repository';
import { useAppContext } from '@/components/AppContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { UserAccount } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { user, authLoading, refreshSession } = useAppContext();

  const [demoUsers, setDemoUsers] = useState<UserAccount[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    repository.getDemoUsers().then(setDemoUsers).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await repository.login(username, password);
      await refreshSession();
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (targetUser: UserAccount) => {
    setError('');
    setSubmitting(true);
    try {
      await repository.quickLogin(targetUser.id);
      await refreshSession();
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick login gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between bg-[var(--bg-page)] text-[var(--text-primary)] px-4 py-6 sm:px-6">
      <div className="max-w-sm w-full mx-auto flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[10px] font-medium text-[var(--text-muted)]">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]"
            aria-hidden="true"
          />
          Mode Preview Lokal
        </span>
        <ThemeToggle compact />
      </div>

      <main className="max-w-sm w-full mx-auto my-8 space-y-7">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <img
            src="/logo.png"
            alt="Bayang Barbershop Panggilan"
            width={76}
            height={76}
            className="mx-auto rounded-2xl border border-[var(--border-strong)] object-cover"
          />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Bayang Barbershop Panggilan
            </h1>
            <p className="text-xs tracking-[0.18em] uppercase text-[var(--accent-gold-text)] mt-1">
              Anywhere You Are • Est. 2024
            </p>
          </div>
        </div>

        {/* Login Form */}
        <section className="surface-card rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Masuk ke Akun
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Kelola jadwal cukur, komisi, dan keuangan harian.
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 text-xs bg-[var(--danger-soft)] text-[var(--danger-text)] border border-current/20"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Username
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="owner / raka / dimas"
                className="w-full rounded-xl px-3.5 min-h-[46px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl pl-3.5 pr-11 min-h-[46px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                  }
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="gold-btn w-full min-h-[46px] rounded-xl px-4 text-sm disabled:opacity-60"
            >
              {submitting ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          {/* Quick Login */}
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Quick Login (Demo)
            </p>
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
              {demoUsers.map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickLogin(demo)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[48px] bg-[var(--bg-page)]/40 hover:bg-[var(--bg-elevated)] text-left transition-colors group"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {demo.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {demo.role === 'owner'
                        ? `Owner • ${demo.username} / ${demo.password}`
                        : `Capster (${demo.commissionPercent}%) • ${demo.username} / ${demo.password}`}
                    </p>
                  </div>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-gold-text)] group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="text-center text-[11px] text-[var(--text-muted)]">
        Bayang Barbershop Panggilan • Est. 2024
      </footer>
    </div>
  );
}
