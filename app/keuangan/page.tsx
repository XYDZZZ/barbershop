'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Edit3,
  HandCoins,
  MessageCircle,
  Plus,
  Receipt,
  Repeat,
  Scale,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AppContext';
import { NativeDialog } from '@/components/NativeDialog';
import { IncomeOutcomeAnalytics } from '@/components/IncomeOutcomeAnalytics';
import { RecurringExpenseModal } from '@/components/RecurringExpenseModal';
import { repository } from '@/lib/repository';
import {
  buildRecordWhatsAppUrl,
  buildSettlementWhatsAppUrl,
  formatDateShort,
  formatDateTime,
  formatMonthLabel,
  formatNumberInput,
  formatRupiah,
  getMonthDateRange,
  parseRupiahInput,
  toLocalDateKey,
  toLocalDateTimeInputValue,
  toLocalMonthKey,
} from '@/lib/format';
import type {
  CapsterSettlementPreview,
  Expense,
  ExpenseCategory,
  Kasbon,
  SettlementRecord,
  UserAccount,
} from '@/lib/types';

type KeuanganTab = 'settlement' | 'analytics' | 'kasbon' | 'expense';
type ExpensePeriod = 'month' | '7d' | 'all';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Listrik & Air',
  'Gaji & Upah',
  'Bonus Capster',
  'Inventaris & Alat',
  'Sewa Tempat',
  'Perlengkapan',
  'Transportasi',
  'Marketing',
  'Operasional',
  'Lainnya',
];

const EXPENSE_PLACEHOLDERS: Record<ExpenseCategory, string> = {
  'Listrik & Air': 'Token listrik / tagihan air bulan ini',
  'Gaji & Upah': 'Gaji bulanan admin / staff',
  'Bonus Capster': 'Bonus target capster',
  'Inventaris & Alat': 'Pembelian clipper / kursi / cermin',
  'Sewa Tempat': 'Sewa basecamp / ruko bulan ini',
  Perlengkapan: 'Pomade, razor blade, neck paper',
  Transportasi: 'Bensin / servis operasional',
  Marketing: 'Iklan Instagram / promo',
  Operasional: 'Laundry cape & disinfektan',
  Lainnya: 'Keterangan pengeluaran...',
};

export default function KeuanganPage() {
  const { user, dataRevision, notifyDataChanged, showToast } = useAppContext();
  const isOwner = user?.role === 'owner';

  const [activeTab, setActiveTab] = useState<KeuanganTab>('settlement');
  const [previews, setPreviews] = useState<CapsterSettlementPreview[]>([]);
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [kasbons, setKasbons] = useState<Kasbon[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [capsters, setCapsters] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Kasbon Modal Form
  const [kasbonDialogOpen, setKasbonDialogOpen] = useState(false);
  const [kasbonCapsterId, setKasbonCapsterId] = useState('');
  const [kasbonAmount, setKasbonAmount] = useState(0);
  const [kasbonNotes, setKasbonNotes] = useState('');
  const [savingKasbon, setSavingKasbon] = useState(false);

  // Expense Filters & Modal Form (Create / Edit)
  const [expPeriod, setExpPeriod] = useState<ExpensePeriod>('month');
  const [expMonth, setExpMonth] = useState(() => toLocalMonthKey(new Date()));
  const [expFilterCat, setExpFilterCat] = useState<'' | ExpenseCategory>('');
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expCategory, setExpCategory] =
    useState<ExpenseCategory>('Listrik & Air');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState(0);
  const [expShowTime, setExpShowTime] = useState(false);
  const [expDate, setExpDate] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Settle confirmation modal
  const [settleTarget, setSettleTarget] =
    useState<CapsterSettlementPreview | null>(null);
  const [settleNotes, setSettleNotes] = useState('');
  const [settling, setSettling] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [allPreviews, allSettlements, allKasbons, allExpenses, capList] =
        await Promise.all([
          repository.getSettlementPreviews(),
          repository.getSettlements(isOwner ? undefined : user.id),
          repository.getKasbons({ capsterId: isOwner ? undefined : user.id }),
          isOwner ? repository.getExpenses() : Promise.resolve([]),
          repository.getCapsters(true),
        ]);

      setPreviews(
        isOwner
          ? allPreviews
          : allPreviews.filter((p) => p.capster.id === user.id)
      );
      setSettlements(allSettlements);
      setKasbons(allKasbons);
      setExpenses(allExpenses);
      setCapsters(capList);

      const activeCap = capList.find((c) => c.isActive);
      if (activeCap && !kasbonCapsterId) {
        setKasbonCapsterId(activeCap.id);
      }
    } finally {
      setLoading(false);
    }
  }, [user, isOwner, kasbonCapsterId]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRevision]);

  const periodFilteredExpenses = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);

    if (expPeriod === 'month') {
      const { start, end } = getMonthDateRange(expMonth);
      return expenses.filter((e) => {
        const key = toLocalDateKey(e.date);
        return (!start || key >= start) && (!end || key <= end);
      });
    }

    if (expPeriod === '7d') {
      const startKey = toLocalDateKey(
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
      );
      return expenses.filter((e) => {
        const key = toLocalDateKey(e.date);
        return key >= startKey && key <= todayKey;
      });
    }

    return expenses;
  }, [expenses, expPeriod, expMonth]);

  const visibleExpenses = useMemo(() => {
    if (!expFilterCat) return periodFilteredExpenses;
    return periodFilteredExpenses.filter((e) => e.category === expFilterCat);
  }, [periodFilteredExpenses, expFilterCat]);

  const expenseBreakdown = useMemo(() => {
    const total = periodFilteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const map = new Map<ExpenseCategory, number>();
    for (const item of periodFilteredExpenses) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.amount);
    }
    const items = Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        percent: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { total, items };
  }, [periodFilteredExpenses]);

  const kasbonSummary = useMemo(() => {
    const activeTotal = kasbons
      .filter((k) => k.settlementId === null)
      .reduce((s, k) => s + k.amount, 0);
    const settledTotal = kasbons
      .filter((k) => k.settlementId !== null)
      .reduce((s, k) => s + k.amount, 0);
    return { activeTotal, settledTotal };
  }, [kasbons]);

  const handleConfirmSettle = async () => {
    if (!settleTarget || !user) return;
    const capName = settleTarget.capster.name;
    setSettling(true);
    try {
      await repository.createSettlement({
        capsterId: settleTarget.capster.id,
        settledByUserId: user.id,
        notes: settleNotes,
      });
      setSettleTarget(null);
      setSettleNotes('');
      notifyDataChanged();
      showToast(`Tutup buku ${capName} berhasil diselesaikan`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyelesaikan tutup buku.',
        'error'
      );
    } finally {
      setSettling(false);
    }
  };

  const openNewKasbonModal = () => {
    const activeCap = capsters.find((c) => c.isActive);
    if (activeCap) setKasbonCapsterId(activeCap.id);
    setKasbonAmount(0);
    setKasbonNotes('');
    setKasbonDialogOpen(true);
  };

  const handleCreateKasbon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setSavingKasbon(true);
    try {
      await repository.createKasbon({
        capsterId: kasbonCapsterId,
        amount: kasbonAmount,
        notes: kasbonNotes,
        createdByUserId: user.id,
      });
      setKasbonDialogOpen(false);
      notifyDataChanged();
      showToast('Kasbon berhasil dicatat');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan kasbon.',
        'error'
      );
    } finally {
      setSavingKasbon(false);
    }
  };

  const openNewExpenseModal = () => {
    setEditingExpense(null);
    setExpCategory('Listrik & Air');
    setExpDesc('');
    setExpAmount(0);
    setExpShowTime(false);
    setExpDate(toLocalDateTimeInputValue(new Date()));
    setExpenseDialogOpen(true);
  };

  const openEditExpenseModal = (exp: Expense) => {
    setEditingExpense(exp);
    setExpCategory(exp.category);
    setExpDesc(exp.description);
    setExpAmount(exp.amount);
    setExpShowTime(true);
    setExpDate(toLocalDateTimeInputValue(exp.date));
    setExpenseDialogOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setSavingExpense(true);
    try {
      const isoDate =
        expShowTime && expDate
          ? new Date(expDate).toISOString()
          : new Date().toISOString();

      if (editingExpense) {
        await repository.updateExpense(editingExpense.id, {
          category: expCategory,
          description: expDesc,
          amount: expAmount,
          date: isoDate,
        });
        setExpenseDialogOpen(false);
        notifyDataChanged();
        showToast('Catatan biaya diperbarui');
      } else {
        await repository.createExpense({
          category: expCategory,
          description: expDesc,
          amount: expAmount,
          date: isoDate,
          createdByUserId: user.id,
        });
        setExpenseDialogOpen(false);
        notifyDataChanged();
        showToast('Biaya baru berhasil dicatat');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.',
        'error'
      );
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteKasbon = async (id: string) => {
    try {
      await repository.deleteKasbon(id);
      notifyDataChanged();
      showToast('Catatan kasbon dihapus', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus kasbon.',
        'error'
      );
    }
  };

  const handleDeleteExpense = async (id: string) => {
    await repository.deleteExpense(id);
    notifyDataChanged();
    showToast('Catatan biaya dihapus', 'info');
  };

  const findCapsterPhone = (capsterId: string) =>
    capsters.find((c) => c.id === capsterId)?.phone;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Clean Contextual Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isOwner ? 'Keuangan & Tutup Buku' : 'Dompet Saya'}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isOwner
                ? 'Kelola tutup buku capster, arus kas, alokasi anggaran, kasbon, dan biaya.'
                : 'Rincian komisi, uang tunai di tangan, dan potongan kasbon Anda.'}
            </p>
          </div>

          {isOwner && activeTab === 'kasbon' ? (
            <button
              type="button"
              onClick={openNewKasbonModal}
              className="gold-btn inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
              <span>Catat Kasbon</span>
            </button>
          ) : null}

          {isOwner && activeTab === 'expense' ? (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setRecurringOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
              >
                <Repeat className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" aria-hidden="true" />
                <span>Biaya Rutin</span>
              </button>
              <button
                type="button"
                onClick={openNewExpenseModal}
                className="gold-btn inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
                <span>Catat Biaya</span>
              </button>
            </div>
          ) : null}
        </header>

        {/* Segmented Pill Tabs */}
        <div
          role="tablist"
          aria-label="Menu keuangan"
          className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        >
          {[
            { id: 'settlement' as KeuanganTab, label: 'Tutup Buku', Icon: Scale },
            ...(isOwner
              ? [
                  {
                    id: 'analytics' as KeuanganTab,
                    label: 'Analisa & Alokasi',
                    Icon: BarChart3,
                  },
                ]
              : []),
            { id: 'kasbon' as KeuanganTab, label: 'Kasbon', Icon: HandCoins },
            ...(isOwner
              ? [
                  {
                    id: 'expense' as KeuanganTab,
                    label: 'Biaya & Keluar',
                    Icon: Receipt,
                  },
                ]
              : []),
          ].map((tabItem) => {
            const selected = activeTab === tabItem.id;
            const Icon = tabItem.Icon;
            return (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tabItem.id)}
                className={`inline-flex items-center justify-center gap-2 px-3.5 min-h-[42px] rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                  selected
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-sm font-semibold'
                    : 'text-[var(--text-muted)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]/40'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    selected ? 'text-[var(--accent-gold-text)]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: TUTUP BUKU */}
        {activeTab === 'settlement' ? (
          <div className="space-y-6">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              <span className="font-medium text-[var(--text-secondary)]">
                Tutup Buku
              </span>{' '}
              adalah rekap & pelunasan bagi hasil periode berjalan. Pembayaran{' '}
              <span className="text-[var(--text-secondary)]">Cash</span> dipegang
              Capster lebih dulu sehingga selisih bagian toko disetorkan ke
              Owner; pembayaran{' '}
              <span className="text-[var(--text-secondary)]">
                QRIS / Transfer
              </span>{' '}
              masuk ke toko lalu hak Capster ditransfer oleh Owner.
            </p>

            {loading ? (
              <div className="surface-card rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
                Menghitung saldo...
              </div>
            ) : previews.length === 0 ? (
              <div className="surface-card rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
                Belum ada capster aktif.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {previews.map((p) => {
                  const hasPending =
                    p.transactionCount > 0 || p.totalKasbon > 0;
                  const waUrl = buildSettlementWhatsAppUrl({
                    capsterName: p.capster.name,
                    capsterPhone: p.capster.phone,
                    periodLabel: 'Saldo Berjalan (Belum Tutup Buku)',
                    ...p,
                  });

                  return (
                    <article
                      key={p.capster.id}
                      className="surface-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h2 className="text-base font-semibold text-[var(--text-primary)]">
                              {p.capster.name}
                            </h2>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                              {p.transactionCount} transaksi belum tutup buku
                            </p>
                          </div>

                          {p.direction === 'owner_to_capster' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--success-soft)] text-[var(--success-text)]">
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                              Owner Transfer
                            </span>
                          ) : p.direction === 'capster_to_owner' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--danger-soft)] text-[var(--danger-text)]">
                              <ArrowDownLeft className="w-3 h-3" aria-hidden="true" />
                              Capster Setor
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Lunas
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-1">
                          <div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Total Hak {isOwner ? 'Capster' : 'Saya'}
                            </p>
                            <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[var(--accent-gold-text)] mt-1">
                              {formatRupiah(p.totalCapsterRights)}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {p.direction === 'owner_to_capster'
                                ? 'Owner Transfer'
                                : p.direction === 'capster_to_owner'
                                  ? 'Setor ke Owner'
                                  : 'Saldo Tutup Buku'}
                            </p>
                            <p
                              className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums mt-1 ${
                                p.direction === 'owner_to_capster'
                                  ? 'text-[var(--success-text)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {formatRupiah(Math.abs(p.netBalance))}
                            </p>
                          </div>
                        </div>

                        {hasPending ? (
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                            {p.direction === 'capster_to_owner'
                              ? `Hak ${formatRupiah(p.totalCapsterRights)} sudah termasuk di uang cash ${formatRupiah(p.totalCashInHand)} yang dipegang; sisa ${formatRupiah(Math.abs(p.netBalance))} disetorkan ke Owner.`
                              : p.direction === 'owner_to_capster'
                                ? `Owner mentransfer ${formatRupiah(p.netBalance)} ke Capster karena sebagian transaksi masuk via QRIS / Transfer.`
                                : 'Total hak sudah pas dengan uang cash yang dipegang dan potongan kasbon.'}
                          </p>
                        ) : null}

                        <dl className="divide-y divide-[var(--border-subtle)] text-xs border-y border-[var(--border-subtle)]">
                          <div className="py-2.5 flex justify-between">
                            <dt className="text-[var(--text-muted)]">
                              Komisi Jasa
                            </dt>
                            <dd className="tabular-nums font-medium">
                              +{formatRupiah(p.totalCommission)}
                            </dd>
                          </div>
                          <div className="py-2.5 flex justify-between">
                            <dt className="text-[var(--text-muted)]">
                              Ongkir & Tips (100%)
                            </dt>
                            <dd className="tabular-nums font-medium">
                              +{formatRupiah(p.totalCallFee + p.totalTips)}
                            </dd>
                          </div>
                          <div className="py-2.5 flex justify-between">
                            <dt className="text-[var(--text-muted)]">
                              Cash di Tangan Capster
                            </dt>
                            <dd className="tabular-nums font-medium text-[var(--danger-text)]">
                              −{formatRupiah(p.totalCashInHand)}
                            </dd>
                          </div>
                          <div className="py-2.5 flex justify-between">
                            <dt className="text-[var(--text-muted)]">
                              Potongan Kasbon ({p.kasbons.length}x)
                            </dt>
                            <dd className="tabular-nums font-medium text-[var(--danger-text)]">
                              −{formatRupiah(p.totalKasbon)}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {hasPending ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[#25D366]/50 text-xs font-medium text-[var(--text-primary)] transition-colors"
                          >
                            <MessageCircle
                              className="w-4 h-4 text-[#25D366]"
                              aria-hidden="true"
                            />
                            <span>Kirim Rekap WA</span>
                          </a>

                          {isOwner ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSettleNotes('');
                                setSettleTarget(p);
                              }}
                              className="gold-btn flex-1 inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs"
                            >
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Tutup Buku</span>
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--text-muted)]">
                          Tidak ada saldo berjalan saat ini.
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Settlement History */}
            <section className="surface-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Riwayat Tutup Buku
                </h2>
              </div>

              {settlements.length === 0 ? (
                <p className="p-8 text-xs text-[var(--text-muted)] text-center">
                  Belum ada riwayat tutup buku.
                </p>
              ) : (
                <>
                  {/* Mobile list */}
                  <ul className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {settlements.map((rec) => (
                      <li
                        key={rec.id}
                        className="px-4 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {rec.capsterNameSnapshot}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                            {formatDateShort(rec.settledAt)} •{' '}
                            {rec.transactionCount}x
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            <p
                              className={`text-sm font-semibold tabular-nums ${
                                rec.netBalance > 0
                                  ? 'text-[var(--success-text)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {formatRupiah(Math.abs(rec.netBalance))}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)]">
                              {rec.direction === 'owner_to_capster'
                                ? 'Transfer'
                                : rec.direction === 'capster_to_owner'
                                  ? 'Setor'
                                  : 'Lunas'}
                            </p>
                          </div>
                          <a
                            href={buildRecordWhatsAppUrl(
                              rec,
                              findCapsterPhone(rec.capsterId)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]"
                          >
                            WA
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-3 px-5 font-medium">Waktu</th>
                          <th className="py-3 px-4 font-medium">Capster</th>
                          <th className="py-3 px-4 font-medium">Keterangan</th>
                          <th className="py-3 px-4 font-medium text-right">
                            Nominal
                          </th>
                          <th className="py-3 px-5 font-medium text-right">
                            Rekap
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {settlements.map((rec) => (
                          <tr key={rec.id}>
                            <td className="py-3.5 px-5 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                              {formatDateTime(rec.settledAt)}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-sm text-[var(--text-primary)]">
                              {rec.capsterNameSnapshot}
                            </td>
                            <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                              {rec.direction === 'owner_to_capster'
                                ? 'Owner Transfer'
                                : rec.direction === 'capster_to_owner'
                                  ? 'Capster Setor'
                                  : 'Impas'}{' '}
                              • {rec.transactionCount} transaksi
                              {rec.notes ? ` • ${rec.notes}` : ''}
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  rec.netBalance > 0
                                    ? 'text-[var(--success-text)]'
                                    : 'text-[var(--text-primary)]'
                                }
                              >
                                {formatRupiah(Math.abs(rec.netBalance))}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <a
                                href={buildRecordWhatsAppUrl(
                                  rec,
                                  findCapsterPhone(rec.capsterId)
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[#25D366]"
                              >
                                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>WA</span>
                              </a>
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
        ) : null}

        {/* TAB 2: ANALISA & ALOKASI (OWNER ONLY) */}
        {activeTab === 'analytics' && isOwner ? (
          <IncomeOutcomeAnalytics />
        ) : null}

        {/* TAB 3: KASBON (FULL-WIDTH LEDGER) */}
        {activeTab === 'kasbon' ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3.5">
              <div className="surface-card rounded-2xl p-4 sm:p-5">
                <p className="text-xs text-[var(--text-muted)]">
                  Kasbon Aktif (Belum Dipotong)
                </p>
                <p className="text-xl font-semibold tabular-nums text-[var(--accent-gold-text)] mt-1">
                  {formatRupiah(kasbonSummary.activeTotal)}
                </p>
              </div>
              <div className="surface-card rounded-2xl p-4 sm:p-5">
                <p className="text-xs text-[var(--text-muted)]">
                  Sudah Dipotong Tutup Buku
                </p>
                <p className="text-xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                  {formatRupiah(kasbonSummary.settledTotal)}
                </p>
              </div>
            </div>

            <section className="surface-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {isOwner ? 'Daftar Kasbon Capster' : 'Riwayat Kasbon Saya'}
                </h2>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {kasbons.length} catatan
                </span>
              </div>

              {kasbons.length === 0 ? (
                <p className="p-8 text-xs text-[var(--text-muted)] text-center">
                  Belum ada catatan kasbon.
                </p>
              ) : (
                <>
                  {/* Mobile list */}
                  <ul className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {kasbons.map((k) => (
                      <li
                        key={k.id}
                        className="px-4 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {k.capsterNameSnapshot}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                            {formatDateShort(k.date)}
                            {k.notes ? ` • ${k.notes}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className="text-sm font-semibold tabular-nums">
                              {formatRupiah(k.amount)}
                            </p>
                            <p
                              className={`text-[10px] font-medium ${
                                k.settlementId
                                  ? 'text-[var(--success-text)]'
                                  : 'text-[var(--accent-gold-text)]'
                              }`}
                            >
                              {k.settlementId ? 'Selesai' : 'Aktif'}
                            </p>
                          </div>
                          {isOwner && k.settlementId === null ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteKasbon(k.id)}
                              aria-label={`Hapus kasbon ${k.capsterNameSnapshot}`}
                              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-3 px-5 font-medium">Waktu</th>
                          <th className="py-3 px-4 font-medium">Capster</th>
                          <th className="py-3 px-4 font-medium">Keterangan</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">
                            Nominal
                          </th>
                          {isOwner ? (
                            <th className="py-3 px-5 font-medium text-right">
                              Aksi
                            </th>
                          ) : null}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {kasbons.map((k) => (
                          <tr key={k.id}>
                            <td className="py-3.5 px-5 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                              {formatDateTime(k.date)}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-sm text-[var(--text-primary)]">
                              {k.capsterNameSnapshot}
                            </td>
                            <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                              {k.notes || '—'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-medium ${
                                  k.settlementId
                                    ? 'text-[var(--success-text)]'
                                    : 'text-[var(--accent-gold-text)]'
                                }`}
                              >
                                {k.settlementId ? 'Sudah Dipotong' : 'Aktif'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                              {formatRupiah(k.amount)}
                            </td>
                            {isOwner ? (
                              <td className="py-3.5 px-5 text-right">
                                {k.settlementId === null ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteKasbon(k.id)}
                                    aria-label={`Hapus kasbon ${k.capsterNameSnapshot}`}
                                    className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                ) : (
                                  <span className="text-[var(--text-muted)]">
                                    —
                                  </span>
                                )}
                              </td>
                            ) : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </div>
        ) : null}

        {/* TAB 4: BIAYA & PENGELUARAN (OWNER ONLY, FULL-WIDTH LEDGER) */}
        {activeTab === 'expense' && isOwner ? (
          <div className="space-y-5">
            {/* Period & Category Breakdown */}
            <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Total Pengeluaran
                    {expPeriod === 'month' && expMonth
                      ? ` (${formatMonthLabel(expMonth)})`
                      : ''}
                  </p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] mt-0.5">
                    {formatRupiah(expenseBreakdown.total)}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="grid grid-cols-3 sm:inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-1 w-full sm:w-auto">
                    {[
                      { id: 'month' as ExpensePeriod, label: 'Per Bulan' },
                      { id: '7d' as ExpensePeriod, label: '7 Hari' },
                      { id: 'all' as ExpensePeriod, label: 'Semua' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setExpPeriod(item.id)}
                        className={`px-3 min-h-[34px] rounded-lg text-xs font-medium transition-all ${
                          expPeriod === item.id
                            ? 'bg-[var(--bg-card)] text-[var(--accent-gold-text)] border border-[var(--border-strong)] shadow-sm font-semibold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {expPeriod === 'month' ? (
                    <input
                      type="month"
                      aria-label="Pilih bulan pengeluaran"
                      value={expMonth}
                      onChange={(e) => {
                        if (e.target.value) setExpMonth(e.target.value);
                      }}
                      className="rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)]"
                    />
                  ) : null}
                </div>
              </div>

              {expenseBreakdown.items.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-[var(--border-subtle)]">
                  {expenseBreakdown.items.map((item) => {
                    const active = expFilterCat === item.category;
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() =>
                          setExpFilterCat((prev) =>
                            prev === item.category ? '' : item.category
                          )
                        }
                        className={`text-left rounded-xl p-3 border transition-colors ${
                          active
                            ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)]'
                            : 'bg-[var(--bg-page)]/40 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="text-[var(--text-muted)] truncate">
                            {item.category}
                          </span>
                          <span className="tabular-nums text-[var(--text-muted)] shrink-0">
                            {item.percent}%
                          </span>
                        </div>
                        <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)] mt-1">
                          {formatRupiah(item.amount)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </section>

            {/* Full-Width Expense Table */}
            <section className="surface-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Riwayat Biaya
                  </h2>
                  {expFilterCat ? (
                    <button
                      type="button"
                      onClick={() => setExpFilterCat('')}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-elevated)] text-[var(--accent-gold-text)] border border-[var(--border-subtle)]"
                    >
                      {expFilterCat} • Reset
                    </button>
                  ) : null}
                </div>

                <select
                  aria-label="Filter kategori pengeluaran"
                  value={expFilterCat}
                  onChange={(e) =>
                    setExpFilterCat(e.target.value as '' | ExpenseCategory)
                  }
                  className="rounded-lg px-3 min-h-[36px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
                >
                  <option value="">Semua Kategori</option>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {visibleExpenses.length === 0 ? (
                <p className="p-8 text-xs text-[var(--text-muted)] text-center">
                  Belum ada catatan biaya pada filter ini.
                </p>
              ) : (
                <>
                  {/* Mobile list */}
                  <ul className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {visibleExpenses.map((exp) => (
                      <li
                        key={exp.id}
                        className="px-4 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {exp.description}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                            {exp.category} • {formatDateShort(exp.date)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-sm font-semibold tabular-nums mr-1">
                            {formatRupiah(exp.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditExpenseModal(exp)}
                            aria-label={`Edit ${exp.description}`}
                            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            aria-label={`Hapus ${exp.description}`}
                            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                          <th className="py-3 px-5 font-medium">Waktu</th>
                          <th className="py-3 px-4 font-medium">Keterangan</th>
                          <th className="py-3 px-4 font-medium">Kategori</th>
                          <th className="py-3 px-4 font-medium text-right">
                            Nominal
                          </th>
                          <th className="py-3 px-5 font-medium text-right">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {visibleExpenses.map((exp) => (
                          <tr key={exp.id}>
                            <td className="py-3.5 px-5 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                              {formatDateTime(exp.date)}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-sm text-[var(--text-primary)]">
                              {exp.description}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                                {exp.category}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                              {formatRupiah(exp.amount)}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openEditExpenseModal(exp)}
                                aria-label={`Edit ${exp.description}`}
                                className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] mr-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteExpense(exp.id)}
                                aria-label={`Hapus ${exp.description}`}
                                className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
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
        ) : null}
      </div>

      {/* Add Kasbon Modal */}
      <NativeDialog
        open={kasbonDialogOpen}
        onClose={() => setKasbonDialogOpen(false)}
        title="Catat Kasbon"
        subtitle="Akan otomatis dipotong saat tutup buku capster."
      >
        <form onSubmit={handleCreateKasbon} className="space-y-4">
          <div>
            <label
              htmlFor="ksb-capster"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Capster
            </label>
            <select
              id="ksb-capster"
              value={kasbonCapsterId}
              onChange={(e) => setKasbonCapsterId(e.target.value)}
              required
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            >
              {capsters
                .filter((c) => c.isActive)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ksb-amount"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Nominal (Rp)
            </label>
            <input
              id="ksb-amount"
              type="text"
              inputMode="numeric"
              required
              autoFocus
              value={formatNumberInput(kasbonAmount)}
              onChange={(e) => setKasbonAmount(parseRupiahInput(e.target.value))}
              placeholder="50.000"
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="ksb-notes"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Keterangan (Opsional)
            </label>
            <input
              id="ksb-notes"
              type="text"
              value={kasbonNotes}
              onChange={(e) => setKasbonNotes(e.target.value)}
              placeholder="Keperluan kasbon..."
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setKasbonDialogOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingKasbon}
              className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
            >
              {savingKasbon ? 'Menyimpan...' : 'Simpan Kasbon'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Add / Edit Expense Modal */}
      <NativeDialog
        open={expenseDialogOpen}
        onClose={() => setExpenseDialogOpen(false)}
        title={editingExpense ? 'Edit Biaya' : 'Catat Biaya / Pengeluaran'}
        subtitle="Pilih pos biaya seperti listrik, gaji, bonus, inventaris, atau sewa."
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <div>
            <label
              htmlFor="exp-cat"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Kategori
            </label>
            <select
              id="exp-cat"
              value={expCategory}
              onChange={(e) =>
                setExpCategory(e.target.value as ExpenseCategory)
              }
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-desc"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Keterangan
            </label>
            <input
              id="exp-desc"
              type="text"
              required
              autoFocus
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder={EXPENSE_PLACEHOLDERS[expCategory]}
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="exp-amount"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Nominal (Rp)
            </label>
            <input
              id="exp-amount"
              type="text"
              inputMode="numeric"
              required
              value={formatNumberInput(expAmount)}
              onChange={(e) => setExpAmount(parseRupiahInput(e.target.value))}
              placeholder="150.000"
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums text-[var(--text-primary)]"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => setExpShowTime((prev) => !prev)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {expShowTime ? 'Sembunyikan tanggal' : 'Ubah tanggal transaksi'}
            </button>
            {expShowTime ? (
              <div className="mt-2">
                <label htmlFor="exp-date" className="sr-only">
                  Waktu
                </label>
                <input
                  id="exp-date"
                  type="datetime-local"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                />
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setExpenseDialogOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingExpense}
              className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
            >
              {savingExpense ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Confirmation Dialog for Tutup Buku */}
      <NativeDialog
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title="Selesaikan Tutup Buku?"
        subtitle="Transaksi dan kasbon yang sedang berjalan akan ditandai selesai."
      >
        {settleTarget ? (
          <div className="space-y-4">
            <dl className="divide-y divide-[var(--border-subtle)] text-xs border-y border-[var(--border-subtle)]">
              <div className="py-2.5 flex justify-between">
                <dt className="text-[var(--text-muted)]">Capster</dt>
                <dd className="font-semibold">
                  {settleTarget.capster.name} ({settleTarget.transactionCount}x)
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[var(--text-muted)]">Hak Capster</dt>
                <dd className="tabular-nums">
                  {formatRupiah(settleTarget.totalCapsterRights)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[var(--text-muted)]">Cash di Tangan</dt>
                <dd className="tabular-nums">
                  −{formatRupiah(settleTarget.totalCashInHand)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[var(--text-muted)]">Kasbon</dt>
                <dd className="tabular-nums">
                  −{formatRupiah(settleTarget.totalKasbon)}
                </dd>
              </div>
              <div className="py-3 flex justify-between text-sm font-semibold">
                <dt>
                  {settleTarget.direction === 'owner_to_capster'
                    ? 'Owner Transfer ke Capster'
                    : settleTarget.direction === 'capster_to_owner'
                      ? 'Capster Setor ke Owner'
                      : 'Saldo Lunas'}
                </dt>
                <dd
                  className={`tabular-nums ${
                    settleTarget.netBalance > 0
                      ? 'text-[var(--success-text)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {formatRupiah(Math.abs(settleTarget.netBalance))}
                </dd>
              </div>
            </dl>

            <div>
              <label
                htmlFor="stl-notes"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Catatan (Opsional)
              </label>
              <input
                id="stl-notes"
                type="text"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder="Misal: Transfer BCA / Setor tunai"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                autoFocus
                onClick={() => setSettleTarget(null)}
                className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={settling}
                onClick={handleConfirmSettle}
                className="gold-btn px-4 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
              >
                {settling ? 'Menyimpan...' : 'Konfirmasi'}
              </button>
            </div>
          </div>
        ) : null}
      </NativeDialog>
      <RecurringExpenseModal
        open={recurringOpen}
        onClose={() => setRecurringOpen(false)}
        defaultMonthKey={expPeriod === 'month' ? expMonth : undefined}
      />
    </AppShell>
  );
}
