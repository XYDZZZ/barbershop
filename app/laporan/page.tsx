'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AppContext';
import { NativeDialog } from '@/components/NativeDialog';
import { repository } from '@/lib/repository';
import {
  formatDateShort,
  formatDateTime,
  formatRupiah,
  getMonthDateRange,
  toLocalDateKey,
  toLocalMonthKey,
} from '@/lib/format';
import type {
  BarbershopDatabase,
  Expense,
  Transaction,
  UserAccount,
} from '@/lib/types';

type ReportPreset = 'month' | '7d' | 'today' | 'all' | 'custom';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function LaporanPage() {
  const { user, dataRevision, notifyDataChanged, refreshSession, showToast } =
    useAppContext();
  const isOwner = user?.role === 'owner';

  const [preset, setPreset] = useState<ReportPreset>('month');
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    return toLocalDateKey(first);
  });
  const [endDate, setEndDate] = useState(() => toLocalDateKey(new Date()));
  const [capsterFilter, setCapsterFilter] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [capsters, setCapsters] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [printedAt, setPrintedAt] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restorePreview, setRestorePreview] =
    useState<BarbershopDatabase | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  useEffect(() => {
    setPrintedAt(formatDateTime(new Date().toISOString()));
  }, [dataRevision]);

  const applyPreset = (next: ReportPreset) => {
    setPreset(next);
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

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [trxList, expList, capList] = await Promise.all([
        repository.getTransactions({
          capsterId: isOwner ? capsterFilter || undefined : user.id,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        isOwner
          ? repository.getExpenses({
              startDate: startDate || undefined,
              endDate: endDate || undefined,
            })
          : Promise.resolve([]),
        isOwner ? repository.getCapsters(true) : Promise.resolve([]),
      ]);
      setTransactions(trxList);
      setExpenses(expList);
      setCapsters(capList);
    } finally {
      setLoading(false);
    }
  }, [user, isOwner, capsterFilter, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRevision]);

  const summary = useMemo(() => {
    const grossTotal = transactions.reduce((s, t) => s + t.grossTotal, 0);
    const serviceTotal = transactions.reduce((s, t) => s + t.servicePrice, 0);
    const capsterRights = transactions.reduce(
      (s, t) => s + t.capsterTotalRights,
      0
    );
    const ownerShare = transactions.reduce((s, t) => s + t.ownerShareAmount, 0);
    const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = ownerShare - expenseTotal;
    return {
      grossTotal,
      serviceTotal,
      capsterRights,
      ownerShare,
      expenseTotal,
      netProfit,
    };
  }, [transactions, expenses]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      map.set(exp.category, (map.get(exp.category) ?? 0) + exp.amount);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Waktu',
      'Capster',
      'Layanan',
      'Pelanggan',
      'Lokasi',
      'Metode Bayar',
      'Harga Layanan (Rp)',
      'Ongkos Panggilan (Rp)',
      'Tips (Rp)',
      'Total Bruto (Rp)',
      'Komisi (%)',
      'Komisi Jasa (Rp)',
      'Total Hak Capster (Rp)',
      'Bagian Toko (Rp)',
      'Status',
    ];

    const rows = transactions.map((t) => [
      t.id,
      formatDateTime(t.date),
      t.capsterNameSnapshot,
      t.serviceNameSnapshot,
      t.customerName ?? '-',
      t.location ?? '-',
      t.paymentMethod.toUpperCase(),
      t.servicePrice,
      t.callFee,
      t.tips,
      t.grossTotal,
      t.commissionPercentSnapshot,
      t.commissionAmount,
      t.capsterTotalRights,
      t.ownerShareAmount,
      t.settlementId ? 'Selesai' : 'Belum Tutup Buku',
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-bayang-barbershop-${toLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV berhasil diunduh');
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadBackup = async () => {
    const db = await repository.exportDatabase();
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bayang-barbershop-backup-${toLocalDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BarbershopDatabase;
      if (
        !parsed ||
        !Array.isArray(parsed.users) ||
        !Array.isArray(parsed.services) ||
        !Array.isArray(parsed.transactions)
      ) {
        throw new Error('Format JSON backup tidak valid.');
      }
      setRestorePreview(parsed);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membaca file backup JSON.',
        'error'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview) return;
    setRestoring(true);
    try {
      await repository.importDatabase(restorePreview);
      await refreshSession();
      notifyDataChanged();
      setRestorePreview(null);
      showToast('Data berhasil dipulihkan dari backup');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Restore data JSON gagal.',
        'error'
      );
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmReset = async () => {
    await repository.resetToDemoData();
    await refreshSession();
    notifyDataChanged();
    setResetDialogOpen(false);
    showToast('Data demo berhasil dikembalikan', 'info');
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <header className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isOwner ? 'Laporan & Backup' : 'Laporan Saya'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Unduh laporan CSV, cetak PDF, atau cadangkan seluruh data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
            >
              <FileSpreadsheet className="w-4 h-4 text-[var(--success-text)]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="gold-btn inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </header>

        {/* Compact Collapsible Filter */}
        <section className="no-print space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="grid grid-cols-4 sm:inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-1 w-full sm:w-auto">
              {[
                { id: 'today' as ReportPreset, label: 'Hari Ini' },
                { id: '7d' as ReportPreset, label: '7 Hari' },
                { id: 'month' as ReportPreset, label: 'Bulan Ini' },
                { id: 'all' as ReportPreset, label: 'Semua' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => applyPreset(chip.id)}
                  className={`px-2.5 sm:px-3 min-h-[34px] rounded-lg text-xs font-medium transition-all ${
                    preset === chip.id
                      ? 'bg-[var(--bg-card)] text-[var(--accent-gold-text)] border border-[var(--border-strong)] shadow-sm font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] sm:min-h-[38px] rounded-xl border text-xs font-medium transition-colors shrink-0 self-end sm:self-auto ${
                filterOpen || capsterFilter || preset === 'custom'
                  ? 'border-[var(--accent-gold)]/50 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter</span>
            </button>
          </div>

          {filterOpen ? (
            <div className="surface-card rounded-2xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="rep-month"
                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                >
                  Pilih Bulan
                </label>
                <input
                  id="rep-month"
                  type="month"
                  defaultValue={toLocalMonthKey(new Date())}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const range = getMonthDateRange(e.target.value);
                    setPreset('custom');
                    setStartDate(range.start);
                    setEndDate(range.end);
                  }}
                  className="rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-start"
                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                >
                  Dari Tanggal
                </label>
                <input
                  id="rep-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setPreset('custom');
                    setStartDate(e.target.value);
                  }}
                  className="rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-end"
                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                >
                  Sampai Tanggal
                </label>
                <input
                  id="rep-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setPreset('custom');
                    setEndDate(e.target.value);
                  }}
                  className="rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                />
              </div>

              {isOwner ? (
                <div>
                  <label
                    htmlFor="rep-cap"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Capster
                  </label>
                  <select
                    id="rep-cap"
                    value={capsterFilter}
                    onChange={(e) => setCapsterFilter(e.target.value)}
                    className="rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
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
            </div>
          ) : null}
        </section>

        {/* Printable Statement */}
        <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Bayang Barbershop Panggilan"
                width={42}
                height={42}
                className="rounded-xl border border-[var(--border-strong)]"
              />
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Bayang Barbershop Panggilan
                </h2>
                <p className="text-xs text-[var(--accent-gold-text)]">
                  Anywhere You Are • Est. 2024
                </p>
              </div>
            </div>

            <div className="text-xs sm:text-right text-[var(--text-muted)] tabular-nums">
              <p className="font-medium text-[var(--text-primary)]">
                Laporan Keuangan
              </p>
              <p>
                {startDate ? formatDateShort(startDate) : 'Awal'} —{' '}
                {endDate ? formatDateShort(endDate) : 'Sekarang'}
              </p>
              <p>Dicetak: {printedAt || '—'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Transaksi</p>
              <p className="text-lg font-semibold tabular-nums mt-0.5">
                {transactions.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Omzet Bruto</p>
              <p className="text-lg font-semibold tabular-nums mt-0.5">
                {formatRupiah(summary.grossTotal)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">Hak Capster</p>
              <p className="text-lg font-semibold tabular-nums text-[var(--accent-gold-text)] mt-0.5">
                {formatRupiah(summary.capsterRights)}
              </p>
            </div>
            {isOwner ? (
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Laba Bersih (Biaya {formatRupiah(summary.expenseTotal)})
                </p>
                <p
                  className={`text-lg font-semibold tabular-nums mt-0.5 ${
                    summary.netProfit >= 0
                      ? 'text-[var(--success-text)]'
                      : 'text-[var(--danger-text)]'
                  }`}
                >
                  {formatRupiah(summary.netProfit)}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Total Jasa
                </p>
                <p className="text-lg font-semibold tabular-nums mt-0.5">
                  {formatRupiah(summary.serviceTotal)}
                </p>
              </div>
            )}
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Menyusun laporan...
            </p>
          ) : transactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Tidak ada transaksi pada periode ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 px-2.5 font-medium">Waktu</th>
                    <th className="py-2.5 px-2.5 font-medium">Capster</th>
                    <th className="py-2.5 px-2.5 font-medium">Layanan</th>
                    <th className="py-2.5 px-2.5 font-medium">Metode</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">
                      Total
                    </th>
                    <th className="py-2.5 px-2.5 font-medium text-right">
                      Hak Capster
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-2.5 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                        {formatDateTime(t.date)}
                      </td>
                      <td className="py-2.5 px-2.5">{t.capsterNameSnapshot}</td>
                      <td className="py-2.5 px-2.5">
                        {t.serviceNameSnapshot}
                        {t.customerName ? ` • ${t.customerName}` : ''}
                      </td>
                      <td className="py-2.5 px-2.5 uppercase text-[var(--text-muted)]">
                        {t.paymentMethod}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-medium tabular-nums whitespace-nowrap">
                        {formatRupiah(t.grossTotal)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-medium tabular-nums text-[var(--accent-gold-text)] whitespace-nowrap">
                        {formatRupiah(t.capsterTotalRights)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {isOwner && expenseByCategory.length > 0 ? (
            <div className="pt-5 border-t border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Rincian Biaya & Pengeluaran
                </h3>
                <span className="text-xs font-semibold tabular-nums">
                  {formatRupiah(summary.expenseTotal)}
                </span>
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-xs">
                {expenseByCategory.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between py-1.5 border-b border-[var(--border-subtle)]"
                  >
                    <dt className="text-[var(--text-muted)]">{item.category}</dt>
                    <dd className="font-medium tabular-nums">
                      {formatRupiah(item.amount)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </section>

        {/* Backup & Restore JSON (Owner Only) */}
        {isOwner ? (
          <section className="no-print surface-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Backup & Restore Data (.JSON)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Simpan cadangan seluruh data aplikasi atau pulihkan ke perangkat
                lain.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-gold)]/50 text-xs font-medium text-[var(--text-primary)]"
              >
                <Download className="w-4 h-4 text-[var(--accent-gold-text)]" aria-hidden="true" />
                <span>Download Backup (.json)</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="sr-only"
                aria-label="Pilih file backup JSON"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-gold)]/50 text-xs font-medium text-[var(--text-primary)]"
              >
                <Upload className="w-4 h-4 text-[var(--accent-gold-text)]" aria-hidden="true" />
                <span>Restore dari JSON</span>
              </button>

              <button
                type="button"
                onClick={() => setResetDialogOpen(true)}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--danger-text)] hover:bg-[var(--danger-soft)] sm:ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Data Demo</span>
              </button>
            </div>
          </section>
        ) : null}
      </div>

      {/* Restore Confirmation Dialog */}
      <NativeDialog
        open={Boolean(restorePreview)}
        onClose={() => setRestorePreview(null)}
        title="Restore dari JSON?"
        subtitle="Data saat ini akan diganti dengan isi file backup."
      >
        {restorePreview ? (
          <div className="space-y-4">
            <dl className="divide-y divide-[var(--border-subtle)] text-xs border-y border-[var(--border-subtle)]">
              <div className="py-2 flex justify-between">
                <dt className="text-[var(--text-muted)]">Akun</dt>
                <dd className="tabular-nums font-medium">
                  {restorePreview.users.length}
                </dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[var(--text-muted)]">Layanan</dt>
                <dd className="tabular-nums font-medium">
                  {restorePreview.services.length}
                </dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[var(--text-muted)]">Transaksi</dt>
                <dd className="tabular-nums font-medium">
                  {restorePreview.transactions.length}
                </dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[var(--text-muted)]">Pengeluaran</dt>
                <dd className="tabular-nums font-medium">
                  {restorePreview.expenses?.length ?? 0}
                </dd>
              </div>
              <div className="py-2 flex justify-between">
                <dt className="text-[var(--text-muted)]">Kasbon</dt>
                <dd className="tabular-nums font-medium">
                  {restorePreview.kasbons?.length ?? 0}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                autoFocus
                onClick={() => setRestorePreview(null)}
                className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={handleConfirmRestore}
                className="gold-btn px-4 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
              >
                {restoring ? 'Memulihkan...' : 'Ya, Restore'}
              </button>
            </div>
          </div>
        ) : null}
      </NativeDialog>

      {/* Reset Demo Confirmation Dialog */}
      <NativeDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        title="Reset ke Data Demo?"
        subtitle="Seluruh perubahan Anda saat ini akan diganti dengan data demo awal."
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Pastikan Anda sudah mengunduh Backup (.json) jika ingin menyimpan
            data saat ini.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              autoFocus
              onClick={() => setResetDialogOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="px-4 min-h-[42px] rounded-xl bg-[var(--danger-text)] text-white text-xs font-semibold"
            >
              Ya, Reset
            </button>
          </div>
        </div>
      </NativeDialog>
    </AppShell>
  );
}
