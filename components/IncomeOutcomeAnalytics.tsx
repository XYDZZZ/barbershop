'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, SlidersHorizontal } from 'lucide-react';
import { NativeDialog } from './NativeDialog';
import { repository, DEFAULT_ALLOCATION_CONFIG } from '@/lib/repository';
import { useAppContext } from './AppContext';
import {
  formatDayLabel,
  formatRupiah,
  getMonthDateRange,
  toLocalDateKey,
  toLocalMonthKey,
} from '@/lib/format';
import type {
  Expense,
  ExpenseCategory,
  IncomeAllocationConfig,
  Transaction,
} from '@/lib/types';

type AnalyticsPeriod = 'today' | '7d' | 'month' | 'all' | 'custom';

function getPeriodRange(period: AnalyticsPeriod): { start: string; end: string } {
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  if (period === 'today') return { start: todayKey, end: todayKey };
  if (period === '7d') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return { start: toLocalDateKey(d), end: todayKey };
  }
  if (period === 'month') {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: toLocalDateKey(d), end: todayKey };
  }
  return { start: '', end: '' };
}

type AllocationBucketKey =
  | 'sewa'
  | 'gajiBonus'
  | 'listrikOps'
  | 'inventaris';

function mapCategoryToBucket(cat: ExpenseCategory): AllocationBucketKey {
  if (cat === 'Sewa Tempat') return 'sewa';
  if (cat === 'Gaji & Upah' || cat === 'Bonus Capster') return 'gajiBonus';
  if (cat === 'Inventaris & Alat' || cat === 'Perlengkapan') return 'inventaris';
  return 'listrikOps';
}

export function IncomeOutcomeAnalytics() {
  const { dataRevision, notifyDataChanged, showToast } = useAppContext();

  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [selectedMonth, setSelectedMonth] = useState(() =>
    toLocalMonthKey(new Date())
  );
  const [startDate, setStartDate] = useState(() => getPeriodRange('month').start);
  const [endDate, setEndDate] = useState(() => getPeriodRange('month').end);
  const [showCustomDates, setShowCustomDates] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [allocConfig, setAllocConfig] = useState<IncomeAllocationConfig>(
    DEFAULT_ALLOCATION_CONFIG
  );
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [draftConfig, setDraftConfig] = useState<IncomeAllocationConfig>(
    DEFAULT_ALLOCATION_CONFIG
  );
  const [configError, setConfigError] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const applyPeriod = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setHoveredIdx(null);
    if (next === 'month') {
      const range = getMonthDateRange(selectedMonth);
      setStartDate(range.start);
      setEndDate(range.end);
    } else if (next !== 'custom') {
      const range = getPeriodRange(next);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  const handleMonthChange = (nextMonth: string) => {
    if (!nextMonth) return;
    setSelectedMonth(nextMonth);
    setPeriod('month');
    const range = getMonthDateRange(nextMonth);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [trxList, expList, cfg] = await Promise.all([
        repository.getTransactions({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        repository.getExpenses({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        repository.getAllocationConfig(),
      ]);
      setTransactions(trxList);
      setExpenses(expList);
      setAllocConfig(cfg);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRevision]);

  const analytics = useMemo(() => {
    const grossIncome = transactions.reduce((s, t) => s + t.grossTotal, 0);
    const capsterShare = transactions.reduce(
      (s, t) => s + t.capsterTotalRights,
      0
    );
    const shopIncome = grossIncome - capsterShare;
    const totalOutcome = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = shopIncome - totalOutcome;

    const avgTicket =
      transactions.length > 0
        ? Math.round(grossIncome / transactions.length)
        : 0;
    const netMarginPct =
      grossIncome > 0 ? Math.round((netProfit / grossIncome) * 100) : 0;
    const outcomeRatioPct =
      shopIncome > 0
        ? Math.round((totalOutcome / shopIncome) * 100)
        : totalOutcome > 0
          ? 100
          : 0;

    const bucketTotals: Record<AllocationBucketKey, number> = {
      sewa: 0,
      gajiBonus: 0,
      listrikOps: 0,
      inventaris: 0,
    };
    const categoryTotals = new Map<ExpenseCategory, number>();

    for (const exp of expenses) {
      const bucket = mapCategoryToBucket(exp.category);
      bucketTotals[bucket] += exp.amount;
      categoryTotals.set(
        exp.category,
        (categoryTotals.get(exp.category) ?? 0) + exp.amount
      );
    }

    const serviceMap = new Map<
      string,
      { name: string; count: number; gross: number }
    >();
    for (const trx of transactions) {
      const prev = serviceMap.get(trx.serviceNameSnapshot) ?? {
        name: trx.serviceNameSnapshot,
        count: 0,
        gross: 0,
      };
      prev.count += 1;
      prev.gross += trx.grossTotal;
      serviceMap.set(trx.serviceNameSnapshot, prev);
    }

    const topService =
      Array.from(serviceMap.values()).sort((a, b) => b.gross - a.gross)[0] ??
      null;

    const topExpense =
      Array.from(categoryTotals.entries())
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount)[0] ?? null;

    const dayMap = new Map<
      string,
      { dateKey: string; shopIncome: number; outcome: number }
    >();
    for (const trx of transactions) {
      const key = toLocalDateKey(trx.date);
      if (!key) continue;
      const cur = dayMap.get(key) ?? { dateKey: key, shopIncome: 0, outcome: 0 };
      cur.shopIncome += trx.ownerShareAmount;
      dayMap.set(key, cur);
    }
    for (const exp of expenses) {
      const key = toLocalDateKey(exp.date);
      if (!key) continue;
      const cur = dayMap.get(key) ?? { dateKey: key, shopIncome: 0, outcome: 0 };
      cur.outcome += exp.amount;
      dayMap.set(key, cur);
    }
    const dailySeries = Array.from(dayMap.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-14);

    return {
      grossIncome,
      capsterShare,
      shopIncome,
      totalOutcome,
      netProfit,
      avgTicket,
      netMarginPct,
      outcomeRatioPct,
      bucketTotals,
      topService,
      topExpense,
      dailySeries,
    };
  }, [transactions, expenses]);

  const allocationRows = useMemo(() => {
    const base = Math.max(0, analytics.shopIncome);
    const reservePct = Math.max(
      0,
      100 -
        allocConfig.sewaPercent -
        allocConfig.gajiBonusPercent -
        allocConfig.listrikOperasionalPercent -
        allocConfig.inventarisPerlengkapanPercent
    );

    const rows = [
      {
        key: 'sewa',
        label: 'Sewa Tempat',
        hint: 'Sewa tempat / basecamp',
        targetPct: allocConfig.sewaPercent,
        actual: analytics.bucketTotals.sewa,
      },
      {
        key: 'gajiBonus',
        label: 'Gaji & Bonus',
        hint: 'Gaji staff & bonus capster',
        targetPct: allocConfig.gajiBonusPercent,
        actual: analytics.bucketTotals.gajiBonus,
      },
      {
        key: 'listrikOps',
        label: 'Listrik & Operasional',
        hint: 'Listrik, air, marketing, transport, ops',
        targetPct: allocConfig.listrikOperasionalPercent,
        actual: analytics.bucketTotals.listrikOps,
      },
      {
        key: 'inventaris',
        label: 'Inventaris & Perlengkapan',
        hint: 'Alat cukur, pomade, silet, perlengkapan',
        targetPct: allocConfig.inventarisPerlengkapanPercent,
        actual: analytics.bucketTotals.inventaris,
      },
    ].map((row) => {
      const targetAmount = Math.round((base * row.targetPct) / 100);
      const diff = targetAmount - row.actual;
      const usedPctOfBudget =
        targetAmount > 0
          ? Math.min(100, Math.round((row.actual / targetAmount) * 100))
          : row.actual > 0
            ? 100
            : 0;
      return { ...row, targetAmount, diff, usedPctOfBudget };
    });

    const reserveTarget = Math.round((base * reservePct) / 100);

    return { rows, reservePct, reserveTarget };
  }, [analytics.shopIncome, analytics.bucketTotals, allocConfig]);

  const openAllocationEditor = () => {
    setDraftConfig({ ...allocConfig });
    setConfigError('');
    setEditOpen(true);
  };

  const draftSum =
    draftConfig.sewaPercent +
    draftConfig.gajiBonusPercent +
    draftConfig.listrikOperasionalPercent +
    draftConfig.inventarisPerlengkapanPercent;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigError('');
    setSavingConfig(true);
    try {
      const saved = await repository.saveAllocationConfig(draftConfig);
      setAllocConfig(saved);
      setEditOpen(false);
      notifyDataChanged();
      showToast('Porsi pembagian income disimpan');
    } catch (err) {
      setConfigError(
        err instanceof Error ? err.message : 'Gagal menyimpan alokasi.'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const maxDailyVal = useMemo(() => {
    const vals = analytics.dailySeries.flatMap((d) => [
      d.shopIncome,
      d.outcome,
    ]);
    return Math.max(50000, ...vals);
  }, [analytics.dailySeries]);

  const activeDay =
    hoveredIdx !== null && analytics.dailySeries[hoveredIdx]
      ? analytics.dailySeries[hoveredIdx]
      : analytics.dailySeries[analytics.dailySeries.length - 1];

  return (
    <div className="space-y-6">
      {/* Compact Period Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-4 sm:inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-1 w-full sm:w-auto">
            {[
              { id: 'today' as AnalyticsPeriod, label: 'Hari Ini' },
              { id: '7d' as AnalyticsPeriod, label: '7 Hari' },
              { id: 'month' as AnalyticsPeriod, label: 'Per Bulan' },
              { id: 'all' as AnalyticsPeriod, label: 'Semua' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPeriod(item.id)}
                className={`px-2.5 sm:px-3 min-h-[34px] rounded-lg text-xs font-medium transition-all ${
                  period === item.id
                    ? 'bg-[var(--bg-card)] text-[var(--accent-gold-text)] border border-[var(--border-strong)] shadow-sm font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {period === 'month' ? (
              <input
                type="month"
                aria-label="Pilih bulan analisa"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="rounded-xl px-3 min-h-[40px] sm:min-h-[38px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
              />
            ) : null}

            <button
              type="button"
              onClick={() => setShowCustomDates((prev) => !prev)}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] sm:min-h-[38px] rounded-xl border text-xs font-medium transition-colors shrink-0 ${
                showCustomDates || period === 'custom'
                  ? 'border-[var(--accent-gold)]/50 bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal</span>
            </button>
          </div>
        </div>

        {showCustomDates ? (
          <div className="surface-card rounded-xl p-3 flex flex-wrap items-center gap-2.5 text-xs">
            <Calendar
              className="w-3.5 h-3.5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="an-start" className="sr-only">
              Dari tanggal
            </label>
            <input
              id="an-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setPeriod('custom');
                setStartDate(e.target.value);
              }}
              className="rounded-lg px-2.5 min-h-[36px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
            />
            <span className="text-[var(--text-muted)]">—</span>
            <label htmlFor="an-end" className="sr-only">
              Sampai tanggal
            </label>
            <input
              id="an-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setPeriod('custom');
                setEndDate(e.target.value);
              }}
              className="rounded-lg px-2.5 min-h-[36px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
            />
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="surface-card rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
          Menghitung laporan keuangan...
        </div>
      ) : (
        <>
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--text-muted)]">
                Income Bersih Toko
              </p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(analytics.shopIncome)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                Omzet {formatRupiah(analytics.grossIncome)}
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--text-muted)]">Total Outcome</p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(analytics.totalOutcome)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {analytics.outcomeRatioPct}% dari income toko
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--text-muted)]">Laba Bersih</p>
              <p
                className={`text-xl sm:text-2xl font-semibold tracking-tight tabular-nums ${
                  analytics.netProfit >= 0
                    ? 'text-[var(--accent-gold-text)]'
                    : 'text-[var(--danger-text)]'
                }`}
              >
                {formatRupiah(analytics.netProfit)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                Margin {analytics.netMarginPct}%
              </p>
            </article>

            <article className="surface-card rounded-2xl p-4 sm:p-5 space-y-1.5">
              <p className="text-xs text-[var(--text-muted)]">
                Rata-rata / Transaksi
              </p>
              <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {formatRupiah(analytics.avgTicket)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {transactions.length} cukur • {expenses.length} biaya
              </p>
            </article>
          </div>

          {/* Income Statement (Laba Rugi) + Kesehatan Bisnis */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Laporan Laba Rugi Ringkas
              </h2>

              <dl className="divide-y divide-[var(--border-subtle)] text-xs border-y border-[var(--border-subtle)]">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-secondary)]">
                    Pendapatan Bruto (Omzet)
                  </dt>
                  <dd className="font-medium tabular-nums">
                    {formatRupiah(analytics.grossIncome)}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    (−) Hak Capster
                  </dt>
                  <dd className="tabular-nums text-[var(--text-muted)]">
                    −{formatRupiah(analytics.capsterShare)}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="font-medium text-[var(--text-primary)]">
                    (=) Income Bersih Toko
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {formatRupiah(analytics.shopIncome)}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">
                    (−) Total Biaya & Pengeluaran
                  </dt>
                  <dd className="tabular-nums text-[var(--danger-text)]">
                    −{formatRupiah(analytics.totalOutcome)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-3 text-sm">
                  <dt className="font-semibold text-[var(--text-primary)]">
                    (=) Laba Bersih
                  </dt>
                  <dd
                    className={`font-bold tabular-nums ${
                      analytics.netProfit >= 0
                        ? 'text-[var(--accent-gold-text)]'
                        : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {formatRupiah(analytics.netProfit)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Kesehatan Kas</span>
                  <span
                    className={`font-semibold ${
                      analytics.outcomeRatioPct <= 75
                        ? 'text-[var(--success-text)]'
                        : analytics.outcomeRatioPct <= 100
                          ? 'text-[var(--accent-gold-text)]'
                          : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {analytics.outcomeRatioPct <= 75
                      ? 'Sehat'
                      : analytics.outcomeRatioPct <= 100
                        ? 'Ketat'
                        : 'Defisit'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Layanan Terlaris</span>
                  <span className="font-medium text-right truncate">
                    {analytics.topService
                      ? `${analytics.topService.name} (${analytics.topService.count}x)`
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Biaya Terbesar</span>
                  <span className="font-medium tabular-nums text-right">
                    {analytics.topExpense
                      ? `${analytics.topExpense.category} (${formatRupiah(analytics.topExpense.amount)})`
                      : '—'}
                  </span>
                </div>
              </div>
            </section>

            {/* Interactive Chart Income vs Outcome */}
            <section className="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-2 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-xs">
                  <span className="font-semibold text-sm text-[var(--text-primary)] mr-1">
                    Income vs Outcome
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--accent-gold)] inline-block"
                      aria-hidden="true"
                    />
                    Income Toko
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--danger-text)]/80 inline-block"
                      aria-hidden="true"
                    />
                    Outcome
                  </span>
                </div>

                {activeDay ? (
                  <div className="text-xs tabular-nums text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)] mr-2">
                      {formatDayLabel(activeDay.dateKey)}:
                    </span>
                    <span className="text-[var(--accent-gold-text)] font-medium mr-2">
                      +{formatRupiah(activeDay.shopIncome)}
                    </span>
                    <span className="text-[var(--danger-text)] font-medium">
                      −{formatRupiah(activeDay.outcome)}
                    </span>
                  </div>
                ) : null}
              </div>

              {analytics.dailySeries.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                  Belum ada catatan income atau outcome pada periode ini.
                </div>
              ) : (
                <div
                  className="h-52 flex items-end gap-1.5 sm:gap-2 pt-3 pb-1 border-b border-[var(--border-subtle)]"
                  role="img"
                  aria-label="Grafik harian perbandingan income toko dan pengeluaran"
                >
                  {analytics.dailySeries.map((day, idx) => {
                    const incPct =
                      day.shopIncome > 0
                        ? Math.max(
                            4,
                            Math.round((day.shopIncome / maxDailyVal) * 100)
                          )
                        : 0;
                    const outPct =
                      day.outcome > 0
                        ? Math.max(
                            4,
                            Math.round((day.outcome / maxDailyVal) * 100)
                          )
                        : 0;
                    const isActive = hoveredIdx === idx;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onFocus={() => setHoveredIdx(idx)}
                        onClick={() => setHoveredIdx(idx)}
                        className={`flex-1 h-full flex flex-col justify-end items-center gap-1.5 rounded-lg px-0.5 transition-colors ${
                          isActive
                            ? 'bg-[var(--bg-elevated)]'
                            : 'hover:bg-[var(--bg-elevated)]/50'
                        }`}
                        aria-label={`${formatDayLabel(day.dateKey)}: Income ${formatRupiah(day.shopIncome)}, Outcome ${formatRupiah(day.outcome)}`}
                      >
                        <div className="w-full flex items-end justify-center gap-1 h-[84%]">
                          <div
                            className="w-1/2 max-w-[12px] rounded-t bg-[var(--accent-gold)] transition-all"
                            style={{ height: `${incPct}%` }}
                          />
                          <div
                            className="w-1/2 max-w-[12px] rounded-t bg-[var(--danger-text)]/80 transition-all"
                            style={{ height: `${outPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[var(--text-muted)] tabular-nums truncate max-w-full">
                          {formatDayLabel(day.dateKey)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Alokasi Pembagian Income (Clean Ledger Table) */}
          <section className="surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Alokasi Pembagian Income Toko
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                  Porsi anggaran dari {formatRupiah(analytics.shopIncome)}{' '}
                  dibandingkan realisasi biaya.
                </p>
              </div>
              <button
                type="button"
                onClick={openAllocationEditor}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-gold)]/50 text-xs font-medium text-[var(--text-primary)] shrink-0 self-start sm:self-auto"
              >
                <SlidersHorizontal
                  className="w-3.5 h-3.5 text-[var(--accent-gold-text)]"
                  aria-hidden="true"
                />
                <span>Atur Porsi</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-3 px-5 font-medium">Pos Anggaran</th>
                    <th className="py-3 px-4 font-medium text-right">Porsi</th>
                    <th className="py-3 px-4 font-medium text-right">Jatah</th>
                    <th className="py-3 px-4 font-medium text-right">Terpakai</th>
                    <th className="py-3 px-5 font-medium text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {allocationRows.rows.map((row) => {
                    const overBudget = row.diff < 0;
                    return (
                      <tr key={row.key}>
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-sm text-[var(--text-primary)]">
                            {row.label}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {row.hint}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums font-medium text-[var(--accent-gold-text)]">
                          {row.targetPct}%
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-secondary)]">
                          {formatRupiah(row.targetAmount)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums font-medium">
                          {formatRupiah(row.actual)}
                        </td>
                        <td className="py-3.5 px-5 text-right tabular-nums font-semibold">
                          <span
                            className={
                              overBudget
                                ? 'text-[var(--danger-text)]'
                                : 'text-[var(--success-text)]'
                            }
                          >
                            {row.diff > 0
                              ? `+${formatRupiah(row.diff)}`
                              : formatRupiah(row.diff)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  <tr className="bg-[var(--bg-elevated)]/35">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-sm text-[var(--text-primary)]">
                        Laba Ditahan / Cadangan
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Sisa bersih setelah seluruh pos biaya
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium text-[var(--text-secondary)]">
                      {allocationRows.reservePct}%
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-secondary)]">
                      {formatRupiah(allocationRows.reserveTarget)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-muted)]">
                      —
                    </td>
                    <td className="py-3.5 px-5 text-right tabular-nums font-semibold">
                      <span
                        className={
                          analytics.netProfit >= 0
                            ? 'text-[var(--accent-gold-text)]'
                            : 'text-[var(--danger-text)]'
                        }
                      >
                        {formatRupiah(analytics.netProfit)}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Edit Allocation Rules Dialog */}
      <NativeDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Atur Porsi Pembagian Income"
        subtitle="Persentase dihitung dari Income Bersih Toko."
      >
        <form onSubmit={handleSaveConfig} className="space-y-4">
          {configError ? (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 text-xs bg-[var(--danger-soft)] text-[var(--danger-text)]"
            >
              {configError}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="alloc-sewa"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Sewa Tempat (%)
              </label>
              <input
                id="alloc-sewa"
                type="number"
                min={0}
                max={100}
                value={draftConfig.sewaPercent}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    sewaPercent: Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
                className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="alloc-gaji"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Gaji & Bonus (%)
              </label>
              <input
                id="alloc-gaji"
                type="number"
                min={0}
                max={100}
                value={draftConfig.gajiBonusPercent}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    gajiBonusPercent: Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
                className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="alloc-listrik"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Listrik & Operasional (%)
              </label>
              <input
                id="alloc-listrik"
                type="number"
                min={0}
                max={100}
                value={draftConfig.listrikOperasionalPercent}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    listrikOperasionalPercent:
                      Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
                className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="alloc-inv"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Inventaris & Perlengkapan (%)
              </label>
              <input
                id="alloc-inv"
                type="number"
                min={0}
                max={100}
                value={draftConfig.inventarisPerlengkapanPercent}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    inventarisPerlengkapanPercent:
                      Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
                className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-xl p-3 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">
              Sisa Laba / Cadangan
            </span>
            <span
              className={`font-semibold tabular-nums ${
                draftSum > 100
                  ? 'text-[var(--danger-text)]'
                  : 'text-[var(--accent-gold-text)]'
              }`}
            >
              {100 - draftSum}%
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingConfig || draftSum > 100}
              className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-50"
            >
              {savingConfig ? 'Menyimpan...' : 'Simpan Porsi'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
