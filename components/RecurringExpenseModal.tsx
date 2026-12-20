'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { NativeDialog } from './NativeDialog';
import { useAppContext } from './AppContext';
import { repository } from '@/lib/repository';
import {
  formatNumberInput,
  formatRupiah,
  parseRupiahInput,
  toLocalDateKey,
  toLocalMonthKey,
} from '@/lib/format';
import type { ExpenseCategory, RecurringExpenseTemplate } from '@/lib/types';

interface RecurringExpenseModalProps {
  open: boolean;
  onClose: () => void;
  defaultMonthKey?: string;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Sewa Tempat',
  'Listrik & Air',
  'Gaji & Upah',
  'Bonus Capster',
  'Inventaris & Alat',
  'Perlengkapan',
  'Transportasi',
  'Marketing',
  'Operasional',
  'Lainnya',
];

export function RecurringExpenseModal({
  open,
  onClose,
  defaultMonthKey,
}: RecurringExpenseModalProps) {
  const { user, notifyDataChanged, showToast } = useAppContext();

  const [templates, setTemplates] = useState<RecurringExpenseTemplate[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);

  const [targetDate, setTargetDate] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCat, setNewCat] = useState<ExpenseCategory>('Sewa Tempat');
  const [newDesc, setNewDesc] = useState('');
  const [newAmount, setNewAmount] = useState(0);
  const [adding, setAdding] = useState(false);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const list = await repository.getRecurringTemplates();
      setTemplates(list);
      setSelectedIds(list.map((t) => t.id));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadTemplates();
    setShowAddForm(false);
    setNewDesc('');
    setNewAmount(0);
    const currentMonth = toLocalMonthKey(new Date());
    if (defaultMonthKey && defaultMonthKey !== currentMonth) {
      setTargetDate(`${defaultMonthKey}-01`);
    } else {
      setTargetDate(toLocalDateKey(new Date()));
    }
  }, [open, defaultMonthKey, loadTemplates]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedTotal = useMemo(
    () =>
      templates
        .filter((t) => selectedIds.includes(t.id))
        .reduce((sum, t) => sum + t.amount, 0),
    [templates, selectedIds]
  );

  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      const created = await repository.createRecurringTemplate({
        category: newCat,
        description: newDesc,
        amount: newAmount,
      });
      setTemplates((prev) => [...prev, created]);
      setSelectedIds((prev) => [...prev, created.id]);
      setNewDesc('');
      setNewAmount(0);
      setShowAddForm(false);
      showToast('Template biaya rutin ditambahkan');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menambah template.',
        'error'
      );
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    await repository.deleteRecurringTemplate(id);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    showToast('Template biaya dihapus', 'info');
  };

  const handleApply = async () => {
    if (!user || selectedIds.length === 0) return;
    setApplying(true);
    try {
      const dateIso = targetDate
        ? new Date(`${targetDate}T09:00:00`).toISOString()
        : new Date().toISOString();
      const created = await repository.applyRecurringTemplates(
        selectedIds,
        dateIso,
        user.id
      );
      notifyDataChanged();
      onClose();
      showToast(`${created.length} biaya rutin berhasil dicatat`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mencatat biaya rutin.',
        'error'
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Template Biaya Rutin"
      subtitle="Centang biaya bulanan yang ingin dicatat sekaligus."
    >
      <div className="space-y-4">
        {/* Target date */}
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="rec-date"
            className="text-xs font-medium text-[var(--text-muted)]"
          >
            Tanggal Pencatatan
          </label>
          <input
            id="rec-date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="rounded-xl px-3 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
          />
        </div>

        {/* Template checklist */}
        {loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            Memuat template...
          </p>
        ) : templates.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
            Belum ada template biaya rutin.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {templates.map((tpl) => {
              const checked = selectedIds.includes(tpl.id);
              return (
                <li
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 bg-[var(--bg-page)]/40"
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(tpl.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-md border transition-colors shrink-0 ${
                        checked
                          ? 'bg-[var(--accent-gold)] border-[var(--accent-gold)] text-[var(--accent-gold-contrast)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-input)]'
                      }`}
                    >
                      {checked ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {tpl.description}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {tpl.category}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatRupiah(tpl.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      aria-label={`Hapus template ${tpl.description}`}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Inline Add New Template */}
        <div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-gold-text)] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showAddForm ? 'Tutup form template' : 'Tambah template baru'}
            </span>
          </button>

          {showAddForm ? (
            <form
              onSubmit={handleAddTemplate}
              className="mt-3 p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="tpl-cat"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="tpl-cat"
                    value={newCat}
                    onChange={(e) =>
                      setNewCat(e.target.value as ExpenseCategory)
                    }
                    className="w-full rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tpl-amt"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Nominal (Rp)
                  </label>
                  <input
                    id="tpl-amt"
                    type="text"
                    inputMode="numeric"
                    required
                    value={formatNumberInput(newAmount)}
                    onChange={(e) =>
                      setNewAmount(parseRupiahInput(e.target.value))
                    }
                    placeholder="250.000"
                    className="w-full rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tpl-desc"
                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                >
                  Keterangan Biaya
                </label>
                <input
                  id="tpl-desc"
                  type="text"
                  required
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Misal: Internet WiFi Basecamp"
                  className="w-full rounded-lg px-2.5 min-h-[38px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={adding}
                  className="px-3.5 min-h-[36px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-medium hover:border-[var(--accent-gold)]"
                >
                  {adding ? 'Menyimpan...' : 'Simpan Template'}
                </button>
              </div>
            </form>
          ) : null}
        </div>

        {/* Footer Action */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {selectedIds.length} pos dipilih
            </p>
            <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {formatRupiah(selectedTotal)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={applying || selectedIds.length === 0}
              onClick={handleApply}
              className="gold-btn px-4 min-h-[42px] rounded-xl text-xs disabled:opacity-50"
            >
              {applying
                ? 'Mencatat...'
                : `Catat ${selectedIds.length} Biaya`}
            </button>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
}
