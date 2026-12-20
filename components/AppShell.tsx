'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FileBarChart2,
  Home,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  RotateCcw,
  Users,
  Wallet,
} from 'lucide-react';
import { useAppContext } from './AppContext';
import { ThemeToggle } from './ThemeToggle';
import { QuickCutModal } from './QuickCutModal';
import { NativeDialog } from './NativeDialog';
import { repository } from '@/lib/repository';

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    authLoading,
    quickCutOpen,
    openQuickCut,
    closeQuickCut,
    logout,
    refreshSession,
    notifyDataChanged,
    showToast,
  } = useAppContext();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetDemoOpen, setResetDemoOpen] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[var(--bg-page)] text-[var(--text-primary)] p-6">
        <img
          src="/logo.png"
          alt="Bayang Barbershop Panggilan"
          width={56}
          height={56}
          className="rounded-2xl border border-[var(--border-strong)]"
        />
        <p className="text-xs tracking-widest uppercase text-[var(--text-muted)]">
          Memuat sesi...
        </p>
      </div>
    );
  }

  const isOwner = user.role === 'owner';

  // Capster strictly gets 3 core destinations: Beranda, Transaksi, Dompet
  const navItems: NavItem[] = isOwner
    ? [
        {
          href: '/',
          label: 'Beranda',
          shortLabel: 'Beranda',
          icon: Home,
        },
        {
          href: '/transaksi',
          label: 'Transaksi',
          shortLabel: 'Transaksi',
          icon: ReceiptText,
        },
        {
          href: '/keuangan',
          label: 'Keuangan & Tutup Buku',
          shortLabel: 'Keuangan',
          icon: Wallet,
        },
        {
          href: '/kelola',
          label: 'Tim & Layanan',
          shortLabel: 'Tim',
          icon: Users,
        },
        {
          href: '/laporan',
          label: 'Laporan & Backup',
          shortLabel: 'Laporan',
          icon: FileBarChart2,
        },
      ]
    : [
        {
          href: '/',
          label: 'Beranda',
          shortLabel: 'Beranda',
          icon: Home,
        },
        {
          href: '/transaksi',
          label: 'Transaksi',
          shortLabel: 'Transaksi',
          icon: ReceiptText,
        },
        {
          href: '/keuangan',
          label: 'Dompet',
          shortLabel: 'Dompet',
          icon: Wallet,
        },
      ];

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    router.replace('/login');
  };

  const handleConfirmResetDemo = async () => {
    setResettingDemo(true);
    try {
      await repository.resetToDemoData();
      const nextUser = await refreshSession();
      notifyDataChanged();
      setResetDemoOpen(false);
      setMobileMenuOpen(false);
      showToast('Data demo berhasil dikembalikan', 'info');
      if (!nextUser) {
        router.replace('/login');
      }
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Slim Sidebar (No duplicate Catat Cukur button here) */}
      <aside className="no-print hidden md:flex md:w-60 md:flex-col md:sticky md:top-0 md:h-dvh border-r border-[var(--border-subtle)] bg-[var(--bg-card)] shrink-0">
        <div className="px-4 py-5 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Bayang Barbershop"
            width={36}
            height={36}
            className="rounded-lg border border-[var(--border-strong)] shrink-0 object-cover"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight truncate text-[var(--text-primary)]">
              Bayang Barber
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Anywhere You Are
            </p>
          </div>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex-1 px-3 py-2 space-y-1 overflow-y-auto"
        >
          {navItems.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-3 px-3 min-h-[40px] rounded-lg text-[13px] transition-colors ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]'
                }`}
              >
                {active ? (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-[var(--accent-gold)]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[var(--accent-gold-text)]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="px-2.5 pt-1 flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] shrink-0"
              aria-hidden="true"
            />
            <span>Mode Preview Lokal</span>
          </div>

          <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium truncate text-[var(--text-primary)]">
                {user.name}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {isOwner ? 'Owner' : `Capster • ${user.commissionPercent}%`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] min-h-[38px] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger-text)] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setResetDemoOpen(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] min-h-[34px] px-2.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset Data Demo</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Slim Header */}
        <header className="no-print md:hidden sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-2.5 bg-[var(--bg-page)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Logo Bayang"
              width={32}
              height={32}
              className="rounded-lg border border-[var(--border-strong)] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight truncate">
                Bayang Barber
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {user.name} • Mode Preview Lokal
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu akun dan pengaturan"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10 pb-28 md:pb-12 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-card)]/95 backdrop-blur-lg border-t border-[var(--border-subtle)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {isOwner ? (
          <div className="grid grid-cols-5 items-center gap-1 max-w-lg mx-auto">
            <Link
              href="/"
              aria-current={pathname === '/' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname === '/'
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Home className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Beranda</span>
            </Link>

            <Link
              href="/transaksi"
              aria-current={pathname.startsWith('/transaksi') ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname.startsWith('/transaksi')
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <ReceiptText className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Transaksi</span>
            </Link>

            <button
              type="button"
              onClick={openQuickCut}
              className="gold-btn flex flex-col items-center justify-center min-h-[48px] -mt-2 rounded-2xl shadow-md px-2 border-2 border-[var(--bg-page)]"
              aria-label="Catat cukur baru"
            >
              <Plus className="w-4 h-4 mb-0.5 stroke-[2.5]" aria-hidden="true" />
              <span className="text-[10px] font-bold leading-none">Cukur</span>
            </button>

            <Link
              href="/keuangan"
              aria-current={pathname.startsWith('/keuangan') ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname.startsWith('/keuangan')
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Wallet className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Keuangan</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname.startsWith('/kelola') || pathname.startsWith('/laporan')
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Menu className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Lainnya</span>
            </button>
          </div>
        ) : (
          /* Capster Mobile Bottom Bar: Strictly 3 nav items + central + Cukur CTA */
          <div className="grid grid-cols-4 items-center gap-1 max-w-md mx-auto">
            <Link
              href="/"
              aria-current={pathname === '/' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname === '/'
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Home className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Beranda</span>
            </Link>

            <Link
              href="/transaksi"
              aria-current={pathname.startsWith('/transaksi') ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname.startsWith('/transaksi')
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <ReceiptText className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Transaksi</span>
            </Link>

            <Link
              href="/keuangan"
              aria-current={pathname.startsWith('/keuangan') ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl text-[11px] transition-colors ${
                pathname.startsWith('/keuangan')
                  ? 'text-[var(--accent-gold-text)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Wallet className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span>Dompet</span>
            </Link>

            <button
              type="button"
              onClick={openQuickCut}
              className="gold-btn flex flex-col items-center justify-center min-h-[46px] rounded-xl shadow-sm px-2"
              aria-label="Catat cukur baru"
            >
              <Plus className="w-4 h-4 mb-0.5 stroke-[2.5]" aria-hidden="true" />
              <span className="text-[10px] font-bold leading-none">Cukur</span>
            </button>
          </div>
        )}
      </nav>

      {/* Mobile Menu Sheet */}
      <NativeDialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title={user.name}
        subtitle={isOwner ? 'Akun Owner' : `Capster • Komisi ${user.commissionPercent}%`}
        variant="drawer"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3.5 min-h-[46px] rounded-xl text-sm transition-colors ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--accent-gold-text)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] px-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]"
                aria-hidden="true"
              />
              <span>Mode Preview Lokal</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <ThemeToggle />
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] text-[var(--danger-text)] min-h-[38px] px-3 text-xs font-medium hover:bg-[var(--danger-soft)] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setResetDemoOpen(true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] min-h-[40px] px-3 text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Data Demo</span>
            </button>
          </div>
        </div>
      </NativeDialog>

      {/* Reset Demo Data Confirmation Dialog */}
      <NativeDialog
        open={resetDemoOpen}
        onClose={() => setResetDemoOpen(false)}
        title="Reset Data Demo?"
        subtitle="Seluruh data uji coba saat ini akan dikembalikan ke data awal."
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Transaksi, kasbon, biaya, atau perubahan profil yang Anda buat akan
            dihapus dan diganti ulang dengan data demo bawaan.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={() => setResetDemoOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={resettingDemo}
              onClick={handleConfirmResetDemo}
              className="px-4 min-h-[42px] rounded-xl bg-[var(--danger-text)] text-white text-xs font-semibold disabled:opacity-60"
            >
              {resettingDemo ? 'Mereset...' : 'Ya, Reset Data'}
            </button>
          </div>
        </div>
      </NativeDialog>

      <QuickCutModal open={quickCutOpen} onClose={closeQuickCut} />
    </div>
  );
}
