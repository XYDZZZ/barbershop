'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AppContext';
import { TransactionDetailDrawer } from '@/components/TransactionDetailDrawer';
import { repository } from '@/lib/repository';
import {
  formatDateShort,
  formatRupiah,
  toLocalDateKey,
} from '@/lib/format';
import type { PaymentMethod, Transaction, UserAccount } from '@/lib/types';

type QuickPeriod = 'all' | 'today' | '7d' | 'month' | 'custom';

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Cash',
  qris: 'QRIS',
  transfer: 'Transfer',
};

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function TransaksiPage() {
  const { user, dataRevision, openQuickCut, notifyDataChanged } =
    useAppContext();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [capsters, setCapsters] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [period, setPeriod] = useState<QuickPeriod>('all');
  const [capsterFilter, setCapsterFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState<'' | PaymentMethod>('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unsettled' | 'settled'
  >('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);

  const isOwner = user?.role === 'owner';

  const applyPeriod = (next: QuickPeriod) => {
    setPeriod(next);
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    if (next === 'today') {
      setStartDate(todayKey);
      setEndDate(todayKey);
    } else if (next === '7d') {
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 6
      );
      setStartDate(toLocalDateKey(start));
      setEndDate(todayKey);
    } else if (next === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toLocalDateKey(start));
      setEndDate(todayKey);
    } else if (next === 'all') {
      setStartDate('');
      setEndDate('');
    }
  };

  const resetFilters = () => {
    setPeriod('all');
    setCapsterFilter('');
    setMethodFilter('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (capsterFilter) count += 1;
    if (methodFilter) count += 1;
    if (statusFilter !== 'all') count += 1;
    if (startDate || endDate) count += 1;
    return count;
  }, [capsterFilter, methodFilter, statusFilter, startDate, endDate]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [trxList, capList] = await Promise.all([
        repository.getTransactions({
          capsterId: isOwner ? capsterFilter || undefined : user.id,
          paymentMethod: methodFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          onlyUnsettled: statusFilter === 'unsettled',
        }),
        isOwner ? repository.getCapsters(true) : Promise.resolve([]),
      ]);

      const finalTrx =
        statusFilter === 'settled'
          ? trxList.filter((t) => t.settlementId !== null)
          : trxList;

      setTransactions(finalTrx);
      setCapsters(capList);
    } finally {
      setLoading(false);
    }
  }, [
    user,
    isOwner,
    capsterFilter,
    methodFilter,
    startDate,
    endDate,
    statusFilter,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRevision]);

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (t) =>
        t.serviceNameSnapshot.toLowerCase().includes(q) ||
        t.capsterNameSnapshot.toLowerCase().includes(q) ||
        (t.customerName ?? '').toLowerCase().includes(q) ||
        (t.location ?? '').toLowerCase().includes(q) ||
        (t.notes ?? '').toLowerCase().includes(q)
    );
  }, [transactions, query]);

  const summary = useMemo(() => {
    return {
      count: filteredTransactions.length,
      gross: filteredTransactions.reduce((s, t) => s + t.grossTotal, 0),
      capsterRights: filteredTransactions.reduce(
        (s, t) => s + t.capsterTotalRights,
        0
      ),
    };
  }, [filteredTransactions]);

  const handleDeleteTransaction = async (trx: Transaction) => {
    await repository.deleteTransaction(trx.id);
    notifyDataChanged();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header — single desktop CTA top-right; mobile uses bottom bar + Cukur */}
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Transaksi
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Riwayat layanan & pendapatan tercatat rapi.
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

        {/* Compact 1-Row Search + Collapsible Filter */}
        <section aria-label="Pencarian dan filter transaksi" className="space-y-3">
          <div className="flex items-center gap-2">
            <search className="flex-1 min-w-0">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="trx-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari layanan, pelanggan, lokasi..."
                  aria-label="Cari transaksi"
                  className="w-full rounded-xl pl-10 pr-3.5 min-h-[44px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </search>

            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              className={`inline-flex items-center gap-2 px-3.5 min-h-[44px] rounded-xl border text-xs font-medium transition-colors shrink-0 ${
                filterOpen || activeFilterCount > 0
                  ? 'border-[var(--accent-gold)]/50 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 ? (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold tabular-nums bg-[var(--accent-gold)] text-[var(--accent-gold-contrast)]">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>

          {/* Quick Period Segmented Bar */}
          <div className="grid grid-cols-4 sm:inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-1 w-full sm:w-auto">
            {[
              { id: 'all' as QuickPeriod, label: 'Semua' },
              { id: 'today' as QuickPeriod, label: 'Hari Ini' },
              { id: '7d' as QuickPeriod, label: '7 Hari' },
              { id: 'month' as QuickPeriod, label: 'Bulan Ini' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => applyPeriod(chip.id)}
                className={`px-2.5 sm:px-3 min-h-[34px] rounded-lg text-xs font-medium transition-all ${
                  period === chip.id
                    ? 'bg-[var(--bg-card)] text-[var(--accent-gold-text)] border border-[var(--border-strong)] shadow-sm font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Collapsible Filter Panel */}
          {filterOpen ? (
            <div className="surface-card rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Filter Lanjutan
                </p>
                <div className="flex items-center gap-3">
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs text-[var(--accent-gold-text)] hover:underline"
                    >
                      Reset
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    aria-label="Tutup filter"
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {isOwner ? (
                  <div>
                    <label
                      htmlFor="trx-capster"
                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                    >
                      Capster
                    </label>
                    <select
                      id="trx-capster"
                      value={capsterFilter}
                      onChange={(e) => setCapsterFilter(e.target.value)}
                      className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Semua Capster</option>
                      {capsters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="trx-method"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Metode Bayar
                  </label>
                  <select
                    id="trx-method"
                    value={methodFilter}
                    onChange={(e) =>
                      setMethodFilter(e.target.value as '' | PaymentMethod)
                    }
                    className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="">Semua Metode</option>
                    <option value="cash">Cash</option>
                    <option value="qris">QRIS</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="trx-status"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="trx-status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as 'all' | 'unsettled' | 'settled'
                      )
                    }
                    className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="all">Semua Status</option>
                    <option value="unsettled">Belum Tutup Buku</option>
                    <option value="settled">Selesai</option>
                  </select>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Rentang Tanggal
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="trx-start" className="sr-only">
                      Dari tanggal
                    </label>
                    <input
                      id="trx-start"
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setPeriod('custom');
                        setStartDate(e.target.value);
                      }}
                      className="w-1/2 rounded-xl px-2 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                    <label htmlFor="trx-end" className="sr-only">
                      Sampai tanggal
                    </label>
                    <input
                      id="trx-end"
                      type="date"
                      value={endDate}
                      onChange={(e) => {
                        setPeriod('custom');
                        setEndDate(e.target.value);
                      }}
                      className="w-1/2 rounded-xl px-2 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {/* Quiet 3-metric Summary */}
        <section className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Transaksi</p>
            <p className="text-lg font-semibold tabular-nums mt-0.5">
              {summary.count}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Total Bruto</p>
            <p className="text-lg font-semibold tabular-nums mt-0.5">
              {formatRupiah(summary.gross)}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Komisi & Hak</p>
            <p className="text-lg font-semibold tabular-nums text-[var(--accent-gold-text)] mt-0.5">
              {formatRupiah(summary.capsterRights)}
            </p>
          </div>
        </section>

        {/* Transaction List: Clean Rows on Mobile, Minimal <=5-Column Table on Desktop */}
        <section className="surface-card rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">
              Memuat transaksi...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">
              Tidak ada transaksi yang sesuai filter.
            </div>
          ) : (
            <>
              {/* Mobile List View (No rigid table, ultra clean rows) */}
              <ul className="md:hidden divide-y divide-[var(--border-subtle)]">
                {filteredTransactions.map((trx) => (
                  <li key={trx.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedTrx(trx)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left active:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {trx.serviceNameSnapshot}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                          {trx.customerName || 'Pelanggan'} •{' '}
                          {formatDateShort(trx.date)} {formatTimeShort(trx.date)}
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

              {/* Desktop Airy Table (Max 5 columns for Owner; 4 for Capster without Capster/Delete cols) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                      <th className="py-3.5 px-5 font-medium">
                        Layanan & Waktu
                      </th>
                      {isOwner ? (
                        <th className="py-3.5 px-4 font-medium">Capster</th>
                      ) : null}
                      <th className="py-3.5 px-4 font-medium">Pelanggan</th>
                      <th className="py-3.5 px-4 font-medium">Metode</th>
                      <th className="py-3.5 px-5 font-medium text-right">
                        Nominal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredTransactions.map((trx) => (
                      <tr
                        key={trx.id}
                        onClick={() => setSelectedTrx(trx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedTrx(trx);
                          }
                        }}
                        tabIndex={0}
                        className="cursor-pointer hover:bg-[var(--bg-elevated)]/60 transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-[var(--text-primary)]">
                            {trx.serviceNameSnapshot}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                            {formatDateShort(trx.date)} •{' '}
                            {formatTimeShort(trx.date)}
                            {trx.settlementId ? ' • Selesai' : ''}
                          </div>
                        </td>

                        {isOwner ? (
                          <td className="py-3.5 px-4 text-xs font-medium text-[var(--text-secondary)]">
                            {trx.capsterNameSnapshot}
                          </td>
                        ) : null}

                        <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)]">
                          {trx.customerName || 'Pelanggan Panggilan'}
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                            {METHOD_LABEL[trx.paymentMethod]}
                          </span>
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatRupiah(trx.grossTotal)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Slide-over Detail Drawer */}
      <TransactionDetailDrawer
        transaction={selectedTrx}
        onClose={() => setSelectedTrx(null)}
        isOwner={isOwner}
        onDelete={handleDeleteTransaction}
      />
    </AppShell>
  );
}
