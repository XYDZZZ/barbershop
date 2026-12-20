'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Plus, SlidersHorizontal } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AppContext';
import { TrendChart, type DailyTrendPoint } from '@/components/TrendChart';
import { TransactionDetailDrawer } from '@/components/TransactionDetailDrawer';
import { repository } from '@/lib/repository';
import {
  formatDateTime,
  formatRupiah,
  getMonthDateRange,
  toLocalDateKey,
  toLocalMonthKey,
} from '@/lib/format';
import type { Expense, Kasbon, Transaction } from '@/lib/types';

type DatePreset = 'today' | '7d' | 'month' | 'all' | 'custom';

function getPresetDates(preset: DatePreset): { start: string; end: string } {
  const now = new Date();
  const todayKey = toLocalDateKey(now);

  if (preset === 'today') {
    return { start: todayKey, end: todayKey };
  }
  if (preset === '7d') {
    const startDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 6
    );
    return { start: toLocalDateKey(startDate), end: todayKey };
  }
  if (preset === 'month') {
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: toLocalDateKey(startDate), end: todayKey };
  }
  return { start: '', end: '' };
}

const METHOD_LABEL: Record<Transaction['paymentMethod'], string> = {
  cash: 'Cash',
  qris: 'QRIS',
  transfer: 'Transfer',
};

export default function DashboardPage() {
  const { user, dataRevision, openQuickCut, notifyDataChanged } =
    useAppContext();

  const [preset, setPreset] = useState<DatePreset>('7d');
  const [startDate, setStartDate] = useState(() => getPresetDates('7d').start);
  const [endDate, setEndDate] = useState(() => getPresetDates('7d').end);
  const [showCustomDates, setShowCustomDates] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [unsettledTrx, setUnsettledTrx] = useState<Transaction[]>([]);
  const [unsettledKasbons, setUnsettledKasbons] = useState<Kasbon[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);

  const isOwner = user?.role === 'owner';

  const applyPreset = (next: DatePreset) => {
    setPreset(next);
    if (next !== 'custom') {
      const range = getPresetDates(next);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const isCapster = user.role === 'capster';
      const [trxList, expList, unsettledList, kasbonList] = await Promise.all([
        repository.getTransactions({
          capsterId: isCapster ? user.id : undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        isCapster
          ? Promise.resolve([])
          : repository.getExpenses({
              startDate: startDate || undefined,
              endDate: endDate || undefined,
            }),
        repository.getTransactions({
          capsterId: isCapster ? user.id : undefined,
          onlyUnsettled: true,
        }),
        repository.getKasbons({
          capsterId: isCapster ? user.id : undefined,
          onlyUnsettled: true,
        }),
      ]);

      setTransactions(trxList);
      setExpenses(expList);
      setUnsettledTrx(unsettledList);
      setUnsettledKasbons(kasbonList);
    } finally {
      setLoading(false);
    }
  }, [user, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRevision]);

  const metrics = useMemo(() => {
    const omzetKotor = transactions.reduce((sum, t) => sum + t.grossTotal, 0);
    const hakCapster = transactions.reduce(
      (sum, t) => sum + t.capsterTotalRights,
      0
    );
    const totalKomisi = transactions.reduce(
      (sum, t) => sum + t.commissionAmount,
      0
    );
    const totalPengeluaran = expenses.reduce((sum, e) => sum + e.amount, 0);
    const labaBersih = omzetKotor - hakCapster - totalPengeluaran;

    const cashInHandUnsettled = unsettledTrx
      .filter((t) => t.paymentMethod === 'cash')
      .reduce((sum, t) => sum + t.grossTotal, 0);

    const activeKasbonTotal = unsettledKasbons.reduce(
      (sum, k) => sum + k.amount,
      0
    );

    const paymentBreakdown = {
      cash: transactions
        .filter((t) => t.paymentMethod === 'cash')
        .reduce((s, t) => s + t.grossTotal, 0),
      qris: transactions
        .filter((t) => t.paymentMethod === 'qris')
        .reduce((s, t) => s + t.grossTotal, 0),
      transfer: transactions
        .filter((t) => t.paymentMethod === 'transfer')
        .reduce((s, t) => s + t.grossTotal, 0),
    };

    return {
      omzetKotor,
      hakCapster,
      totalKomisi,
      totalPengeluaran,
      labaBersih,
      cashInHandUnsettled,
      activeKasbonTotal,
      paymentBreakdown,
    };
  }, [transactions, expenses, unsettledTrx, unsettledKasbons]);

  const trendPoints = useMemo<DailyTrendPoint[]>(() => {
    const map = new Map<string, DailyTrendPoint>();

    for (const trx of transactions) {
      const key = toLocalDateKey(trx.date);
      if (!key) continue;
      const existing = map.get(key) ?? {
        dateKey: key,
        grossTotal: 0,
        capsterRights: 0,
        netResult: 0,
        count: 0,
      };
      existing.grossTotal += trx.grossTotal;
      existing.capsterRights += trx.capsterTotalRights;
      existing.netResult += trx.ownerShareAmount;
      existing.count += 1;
      map.set(key, existing);
    }

    for (const exp of expenses) {
      const key = toLocalDateKey(exp.date);
      if (!key) continue;
      const existing = map.get(key) ?? {
        dateKey: key,
        grossTotal: 0,
        capsterRights: 0,
        netResult: 0,
        count: 0,
      };
      existing.netResult -= exp.amount;
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );
  }, [transactions, expenses]);

  const handleDeleteTransaction = async (trx: Transaction) => {
    await repository.deleteTransaction(trx.id);
    notifyDataChanged();
  };

  return (
    <AppShell>
      <div className="space-y-7">
        {/* Header — single desktop CTA in top-right, zero mobile duplication */}
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Halo, {user?.name}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isOwner
                ? 'Ringkasan omzet, komisi, dan arus kas operasional.'
                : 'Ringkasan pendapatan, komisi, dan saldo aktif Anda.'}
            </p>
          </div>

          <button
            type="button"
            onClick={openQuickCut}
            className="gold-btn hidden md:inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
            <span>Catat Cukur</span>
          </button>
        </header>

        {/* Compact Date Filter */}
        <section aria-label="Filter periode" className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="grid grid-cols-4 sm:inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-1 w-full sm:w-auto">
              {[
                { id: 'today' as DatePreset, label: 'Hari Ini' },
                { id: '7d' as DatePreset, label: '7 Hari' },
                { id: 'month' as DatePreset, label: 'Bulan Ini' },
                { id: 'all' as DatePreset, label: 'Semua' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  className={`px-2.5 sm:px-3 min-h-[34px] rounded-lg text-xs font-medium transition-all ${
                    preset === item.id
                      ? 'bg-[var(--bg-card)] text-[var(--accent-gold-text)] border border-[var(--border-strong)] shadow-sm font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCustomDates((prev) => !prev)}
              aria-expanded={showCustomDates}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] sm:min-h-[38px] rounded-xl border text-xs font-medium transition-colors shrink-0 self-end sm:self-auto ${
                showCustomDates || preset === 'custom'
                  ? 'border-[var(--accent-gold)]/50 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal</span>
            </button>
          </div>

          {showCustomDates ? (
            <div className="surface-card rounded-xl p-3 flex flex-wrap items-center gap-2.5 text-xs">
              <Calendar
                className="w-3.5 h-3.5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="dash-month" className="text-[var(--text-muted)]">
                Bulan:
              </label>
              <input
                id="dash-month"
                type="month"
                defaultValue={toLocalMonthKey(new Date())}
                onChange={(e) => {
                  if (!e.target.value) return;
                  const range = getMonthDateRange(e.target.value);
                  setPreset('custom');
                  setStartDate(range.start);
                  setEndDate(range.end);
                }}
                className="rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <span className="text-[var(--border-strong)] hidden sm:inline">|</span>
              <label htmlFor="dash-start" className="sr-only">
                Dari tanggal
              </label>
              <input
                id="dash-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setPreset('custom');
                  setStartDate(e.target.value);
                }}
                className="rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
              <span className="text-[var(--text-muted)]">—</span>
              <label htmlFor="dash-end" className="sr-only">
                Sampai tanggal
              </label>
              <input
                id="dash-end"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setPreset('custom');
                  setEndDate(e.target.value);
                }}
                className="rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
              />
            </div>
          ) : null}
        </section>

        {/* Clean Airy KPI Cards */}
        {isOwner ? (
          <section
            aria-label="Ringkasan angka utama"
            className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4"
          >
            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2 col-span-2 sm:col-span-1">
              <p className="text-xs text-[var(--text-muted)]">Omzet Kotor</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.omzetKotor)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {transactions.length} transaksi
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Laba Bersih</p>
              <p
                className={`text-xl sm:text-2xl font-semibold tracking-tight tabular-nums ${
                  metrics.labaBersih >= 0
                    ? 'text-[var(--accent-gold-text)]'
                    : 'text-[var(--danger-text)]'
                }`}
              >
                {formatRupiah(metrics.labaBersih)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Setelah biaya & komisi
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Hak Capster</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.hakCapster)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Komisi, ongkir & tips
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Pengeluaran</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.totalPengeluaran)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {expenses.length} catatan biaya
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2 col-span-2 lg:col-span-1">
              <p className="text-xs text-[var(--text-muted)]">
                Cash di Capster
              </p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.cashInHandUnsettled)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Belum tutup buku
              </p>
            </article>
          </section>
        ) : (
          <section
            aria-label="Ringkasan pendapatan saya"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2 col-span-2 sm:col-span-1">
              <p className="text-xs text-[var(--text-muted)]">Total Hak Saya</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--accent-gold-text)]">
                {formatRupiah(metrics.hakCapster)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {transactions.length} layanan tercatat
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Komisi Jasa</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.totalKomisi)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Di luar ongkir & tips
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">
                Cash di Tangan
              </p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.cashInHandUnsettled)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Belum tutup buku
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
              <p className="text-xs text-[var(--text-muted)]">Kasbon Aktif</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(metrics.activeKasbonTotal)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Dipotong saat tutup buku
              </p>
            </article>
          </section>
        )}

        {/* Chart & Payment Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Tren Harian
            </h2>
            {loading ? (
              <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)]">
                Memuat grafik...
              </div>
            ) : (
              <TrendChart points={trendPoints} role={user?.role ?? 'capster'} />
            )}
          </section>

          <section className="surface-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Metode Bayar
              </h2>

              <div className="space-y-3.5">
                {[
                  {
                    label: 'Cash',
                    value: metrics.paymentBreakdown.cash,
                    color: 'bg-[var(--accent-gold)]',
                  },
                  {
                    label: 'QRIS',
                    value: metrics.paymentBreakdown.qris,
                    color: 'bg-[var(--success-text)]',
                  },
                  {
                    label: 'Transfer',
                    value: metrics.paymentBreakdown.transfer,
                    color: 'bg-[var(--info-text)]',
                  },
                ].map((item) => {
                  const pct =
                    metrics.omzetKotor > 0
                      ? Math.round((item.value / metrics.omzetKotor) * 100)
                      : 0;
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-muted)]">
                          {item.label}
                        </span>
                        <span className="font-medium tabular-nums text-[var(--text-primary)]">
                          {formatRupiah(item.value)}{' '}
                          <span className="text-[var(--text-muted)]">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <Link
                href="/keuangan"
                className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-gold-text)] hover:underline"
              >
                <span>{isOwner ? 'Kelola Tutup Buku' : 'Lihat Dompet'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              {isOwner ? (
                <Link
                  href="/laporan"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Laporan
                </Link>
              ) : null}
            </div>
          </section>
        </div>

        {/* Clean Recent Transactions List */}
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Transaksi Terbaru
            </h2>
            <Link
              href="/transaksi"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-gold-text)] hover:underline"
            >
              <span>Semua</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              Belum ada transaksi pada periode ini.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {transactions.slice(0, 5).map((trx) => (
                <li key={trx.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedTrx(trx)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-elevated)]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {trx.serviceNameSnapshot}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                        {isOwner ? `${trx.capsterNameSnapshot} • ` : ''}
                        {trx.customerName || 'Pelanggan'} •{' '}
                        {formatDateTime(trx.date)}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatRupiah(trx.grossTotal)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                        {METHOD_LABEL[trx.paymentMethod]}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <TransactionDetailDrawer
        transaction={selectedTrx}
        onClose={() => setSelectedTrx(null)}
        isOwner={isOwner}
        onDelete={handleDeleteTransaction}
      />
    </AppShell>
  );
}
