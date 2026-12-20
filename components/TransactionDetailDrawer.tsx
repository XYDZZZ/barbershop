'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { NativeDialog } from './NativeDialog';
import { useAppContext } from './AppContext';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { Transaction } from '@/lib/types';

interface TransactionDetailDrawerProps {
  transaction: Transaction | null;
  onClose: () => void;
  isOwner: boolean;
  onDelete?: (trx: Transaction) => Promise<void>;
}

const METHOD_LABEL: Record<Transaction['paymentMethod'], string> = {
  cash: 'Cash',
  qris: 'QRIS',
  transfer: 'Transfer',
};

export function TransactionDetailDrawer({
  transaction,
  onClose,
  isOwner,
  onDelete,
}: TransactionDetailDrawerProps) {
  const { showToast } = useAppContext();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleClose = () => {
    setConfirmingDelete(false);
    onClose();
  };

  const handleDelete = async () => {
    if (!transaction || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(transaction);
      setConfirmingDelete(false);
      onClose();
      showToast('Transaksi berhasil dihapus', 'info');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <NativeDialog
      open={Boolean(transaction)}
      onClose={handleClose}
      title={transaction?.serviceNameSnapshot ?? 'Detail Transaksi'}
      subtitle={transaction ? formatDateTime(transaction.date) : undefined}
      variant="drawer"
    >
      {transaction ? (
        <div className="space-y-6">
          {/* Primary Nominal Header */}
          <div className="pb-5 border-b border-[var(--border-subtle)] flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Total Tagihan</p>
              <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] mt-1">
                {formatRupiah(transaction.grossTotal)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                {METHOD_LABEL[transaction.paymentMethod]}
              </span>
              <span
                className={`text-[11px] font-medium ${
                  transaction.settlementId
                    ? 'text-[var(--success-text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {transaction.settlementId ? 'Selesai' : 'Belum Tutup Buku'}
              </span>
            </div>
          </div>

          {/* Info Pelanggan & Capster */}
          <dl className="divide-y divide-[var(--border-subtle)] text-sm">
            {isOwner ? (
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)]">Capster</dt>
                <dd className="font-medium text-right">
                  {transaction.capsterNameSnapshot}
                </dd>
              </div>
            ) : null}

            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-xs text-[var(--text-muted)]">Pelanggan</dt>
              <dd className="font-medium text-right">
                {transaction.customerName || 'Pelanggan Panggilan'}
              </dd>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-xs text-[var(--text-muted)]">Lokasi</dt>
              <dd className="font-medium text-right">
                {transaction.location || '—'}
              </dd>
            </div>

            {transaction.notes ? (
              <div className="py-3 flex items-start justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)] shrink-0">
                  Catatan
                </dt>
                <dd className="text-xs text-[var(--text-secondary)] text-right">
                  {transaction.notes}
                </dd>
              </div>
            ) : null}
          </dl>

          {/* Rincian Biaya */}
          <div className="space-y-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Rincian Nominal
            </h2>
            <dl className="divide-y divide-[var(--border-subtle)] text-sm border-y border-[var(--border-subtle)]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)]">Harga Jasa</dt>
                <dd className="tabular-nums font-medium">
                  {formatRupiah(transaction.servicePrice)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)]">
                  Ongkos Panggilan (100% Capster)
                </dt>
                <dd className="tabular-nums font-medium">
                  {formatRupiah(transaction.callFee)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)]">
                  Tips (100% Capster)
                </dt>
                <dd className="tabular-nums font-medium">
                  {formatRupiah(transaction.tips)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Pembagian */}
          <div className="space-y-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Pembagian Hasil
            </h2>
            <dl className="divide-y divide-[var(--border-subtle)] text-sm border-y border-[var(--border-subtle)]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-xs text-[var(--text-muted)]">
                  Komisi Jasa ({transaction.commissionPercentSnapshot}%)
                </dt>
                <dd className="tabular-nums font-medium">
                  {formatRupiah(transaction.commissionAmount)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-xs font-medium text-[var(--text-primary)]">
                  Total Hak Capster
                </dt>
                <dd className="tabular-nums font-bold text-[var(--accent-gold-text)]">
                  {formatRupiah(transaction.capsterTotalRights)}
                </dd>
              </div>
              {isOwner ? (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-xs text-[var(--text-muted)]">
                    Bagian Toko
                  </dt>
                  <dd className="tabular-nums font-medium">
                    {formatRupiah(transaction.ownerShareAmount)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          {/* Owner-only delete action for unsettled transaction */}
          {isOwner && transaction.settlementId === null && onDelete ? (
            <div className="pt-2">
              {!confirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--danger-text)] hover:bg-[var(--danger-soft)] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus Transaksi</span>
                </button>
              ) : (
                <div className="rounded-xl p-3.5 border border-[var(--danger-text)]/30 bg-[var(--danger-soft)] space-y-2.5">
                  <p className="text-xs text-[var(--danger-text)] font-medium">
                    Yakin hapus transaksi ini? Data tidak dapat dikembalikan.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setConfirmingDelete(false)}
                      className="flex-1 min-h-[38px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-medium"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="flex-1 min-h-[38px] rounded-lg bg-[var(--danger-text)] text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </NativeDialog>
  );
}
