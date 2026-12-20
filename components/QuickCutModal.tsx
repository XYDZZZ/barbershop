'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  ChevronDown,
  ChevronUp,
  QrCode,
} from 'lucide-react';
import { NativeDialog } from './NativeDialog';
import { useAppContext } from './AppContext';
import { repository } from '@/lib/repository';
import {
  formatNumberInput,
  formatRupiah,
  parseRupiahInput,
  toLocalDateTimeInputValue,
} from '@/lib/format';
import type { PaymentMethod, ServiceItem, UserAccount } from '@/lib/types';

interface QuickCutModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function QuickCutModal({
  open,
  onClose,
  onCreated,
}: QuickCutModalProps) {
  const { user, notifyDataChanged, showToast } = useAppContext();

  const [capsters, setCapsters] = useState<UserAccount[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [capsterId, setCapsterId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [servicePrice, setServicePrice] = useState(0);
  const [hasCallFee, setHasCallFee] = useState(false);
  const [callFee, setCallFee] = useState(0);
  const [tips, setTips] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');

  // Optional fields hidden behind 1-tap disclosure
  const [showExtras, setShowExtras] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [notes, setNotes] = useState('');

  const callFeeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    setLoading(true);
    setError('');
    setShowExtras(false);
    setHasCallFee(false);
    setCallFee(0);
    setTips(0);
    setDateTimeLocal(toLocalDateTimeInputValue(new Date()));
    setCustomerName('');
    setLocation('');
    setPaymentMethod('cash');
    setNotes('');

    Promise.all([
      repository.getCapsters(false),
      repository.getServices(false),
    ])
      .then(([capList, srvList]) => {
        if (!active) return;
        setCapsters(capList);
        setServices(srvList);

        if (user.role === 'capster') {
          setCapsterId(user.id);
        } else {
          setCapsterId(capList[0]?.id ?? '');
        }

        const firstService = srvList[0];
        if (firstService) {
          setServiceId(firstService.id);
          setServicePrice(firstService.price);
        } else {
          setServiceId('');
          setServicePrice(0);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, user]);

  const effectiveCallFee = hasCallFee ? callFee : 0;

  const selectedCapster = useMemo(
    () =>
      capsters.find((c) => c.id === capsterId) ??
      (user?.role === 'capster' ? user : undefined),
    [capsters, capsterId, user]
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId]
  );

  const preview = useMemo(() => {
    const hasServiceOverride =
      selectedService?.commissionPercentOverride !== null &&
      selectedService?.commissionPercentOverride !== undefined;
    const percent = hasServiceOverride
      ? (selectedService?.commissionPercentOverride as number)
      : (selectedCapster?.commissionPercent ?? 0);
    const commissionAmount = Math.round((servicePrice * percent) / 100);
    const capsterRights = commissionAmount + effectiveCallFee + tips;
    const grossTotal = servicePrice + effectiveCallFee + tips;
    return {
      percent,
      capsterRights,
      grossTotal,
    };
  }, [selectedCapster, selectedService, servicePrice, effectiveCallFee, tips]);

  const handleServiceChange = (nextServiceId: string) => {
    setServiceId(nextServiceId);
    const found = services.find((s) => s.id === nextServiceId);
    if (found) {
      setServicePrice(found.price);
    }
  };

  const handleToggleCallFee = (enable: boolean) => {
    setHasCallFee(enable);
    if (!enable) {
      setCallFee(0);
    } else {
      requestAnimationFrame(() => {
        callFeeInputRef.current?.focus();
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    if (!capsterId) {
      setError('Pilih capster terlebih dahulu.');
      return;
    }
    if (!serviceId) {
      setError('Pilih layanan terlebih dahulu.');
      return;
    }
    if (servicePrice <= 0) {
      setError('Harga layanan harus lebih dari Rp 0.');
      return;
    }

    setSubmitting(true);
    try {
      const isoDate =
        showExtras && dateTimeLocal
          ? new Date(dateTimeLocal).toISOString()
          : new Date().toISOString();

      await repository.createTransaction({
        date: isoDate,
        capsterId: user.role === 'capster' ? user.id : capsterId,
        serviceId,
        customerName,
        location,
        servicePrice,
        callFee: effectiveCallFee,
        tips,
        paymentMethod,
        notes,
        createdByUserId: user.id,
      });

      notifyDataChanged();
      onCreated?.();
      onClose();
      showToast('Transaksi cukur berhasil dicatat');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isOwner = user?.role === 'owner';

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Catat Cukur"
      subtitle={
        user?.role === 'capster'
          ? `${user.name} • Komisi ${preview.percent}%`
          : 'Input cepat transaksi'
      }
    >
      {loading ? (
        <div className="py-8 text-center text-xs text-[var(--text-muted)]">
          Memuat...
        </div>
      ) : services.length === 0 || (isOwner && capsters.length === 0) ? (
        <div className="rounded-xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]">
          Pastikan minimal ada 1 capster aktif dan 1 layanan aktif di menu Tim &
          Layanan.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 text-xs bg-[var(--danger-soft)] text-[var(--danger-text)] border border-current/20"
            >
              {error}
            </div>
          ) : null}

          {/* Owner-only Capster selector */}
          {isOwner ? (
            <div>
              <label
                htmlFor="qc-capster"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Capster
              </label>
              <select
                id="qc-capster"
                name="capsterId"
                value={capsterId}
                onChange={(e) => setCapsterId(e.target.value)}
                required
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
              >
                {capsters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.commissionPercent}%)
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* 1-tap Service Picker */}
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-[var(--text-muted)]">
              Pilih Layanan
            </legend>
            {services.length <= 6 ? (
              <div className="grid grid-cols-2 gap-2">
                {services.map((s) => {
                  const selected = serviceId === s.id;
                  return (
                    <label
                      key={s.id}
                      className={`cursor-pointer rounded-xl px-3 py-2.5 border transition-colors ${
                        selected
                          ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="serviceId"
                        value={s.id}
                        checked={selected}
                        onChange={() => handleServiceChange(s.id)}
                        className="sr-only"
                      />
                      <span className="block text-xs font-medium truncate">
                        {s.name}
                      </span>
                      <span
                        className={`block text-xs tabular-nums mt-0.5 ${
                          selected
                            ? 'text-[var(--accent-gold-text)] font-semibold'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {formatRupiah(selected ? servicePrice : s.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <select
                id="qc-service"
                name="serviceId"
                value={serviceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                required
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {formatRupiah(s.price)}
                  </option>
                ))}
              </select>
            )}
          </fieldset>

          {/* Ongkir Option (Auto Rp 0) */}
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-[var(--text-muted)]">
              Ongkos Panggilan
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <label
                className={`cursor-pointer flex items-center justify-center rounded-xl px-3 min-h-[40px] border text-xs font-medium transition-colors ${
                  !hasCallFee
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                }`}
              >
                <input
                  type="radio"
                  name="callFeeMode"
                  checked={!hasCallFee}
                  onChange={() => handleToggleCallFee(false)}
                  className="sr-only"
                />
                <span>Tanpa Ongkir (Rp 0)</span>
              </label>

              <label
                className={`cursor-pointer flex items-center justify-center rounded-xl px-3 min-h-[40px] border text-xs font-medium transition-colors ${
                  hasCallFee
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                }`}
              >
                <input
                  type="radio"
                  name="callFeeMode"
                  checked={hasCallFee}
                  onChange={() => handleToggleCallFee(true)}
                  className="sr-only"
                />
                <span>Pakai Ongkir</span>
              </label>
            </div>
          </fieldset>

          {/* Dynamic Nominal Inputs: Ongkir (if enabled) + Tips */}
          <div
            className={`grid gap-3 ${
              hasCallFee ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {hasCallFee ? (
              <div>
                <label
                  htmlFor="qc-callfee"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1"
                >
                  Nominal Ongkir (Rp)
                </label>
                <input
                  ref={callFeeInputRef}
                  id="qc-callfee"
                  name="callFee"
                  type="text"
                  inputMode="numeric"
                  value={formatNumberInput(callFee)}
                  onChange={(e) => setCallFee(parseRupiahInput(e.target.value))}
                  placeholder="15.000"
                  className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-medium tabular-nums text-[var(--text-primary)]"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="qc-tips"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Tips (Opsional)
              </label>
              <input
                id="qc-tips"
                name="tips"
                type="text"
                inputMode="numeric"
                value={formatNumberInput(tips)}
                onChange={(e) => setTips(parseRupiahInput(e.target.value))}
                placeholder="Rp 0"
                className="w-full rounded-xl px-3 min-h-[42px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-medium tabular-nums text-[var(--text-primary)]"
              />
            </div>
          </div>

          {/* Payment Method */}
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-[var(--text-muted)]">
              Metode Bayar
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'cash' as PaymentMethod, label: 'Cash', Icon: Banknote },
                { id: 'qris' as PaymentMethod, label: 'QRIS', Icon: QrCode },
                {
                  id: 'transfer' as PaymentMethod,
                  label: 'Transfer',
                  Icon: Building2,
                },
              ].map(({ id, label, Icon }) => {
                const checked = paymentMethod === id;
                return (
                  <label
                    key={id}
                    className={`cursor-pointer flex items-center justify-center gap-1.5 rounded-xl px-2.5 min-h-[42px] border text-xs font-medium transition-colors ${
                      checked
                        ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={id}
                      checked={checked}
                      onChange={() => setPaymentMethod(id)}
                      className="sr-only"
                    />
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        checked ? 'text-[var(--accent-gold-text)]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Optional Details Disclosure */}
          <div>
            <button
              type="button"
              onClick={() => setShowExtras((prev) => !prev)}
              aria-expanded={showExtras}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] py-1"
            >
              {showExtras ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {showExtras
                  ? 'Sembunyikan detail opsional'
                  : 'Tambah pelanggan, lokasi, atau ubah harga'}
              </span>
            </button>

            {showExtras ? (
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="qc-customer"
                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                    >
                      Nama Pelanggan
                    </label>
                    <input
                      id="qc-customer"
                      name="customerName"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qc-location"
                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                    >
                      Lokasi
                    </label>
                    <input
                      id="qc-location"
                      name="location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Area / alamat"
                      className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="qc-price"
                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                    >
                      Ubah Harga Jasa (Rp)
                    </label>
                    <input
                      id="qc-price"
                      name="servicePrice"
                      type="text"
                      inputMode="numeric"
                      value={formatNumberInput(servicePrice)}
                      onChange={(e) =>
                        setServicePrice(parseRupiahInput(e.target.value))
                      }
                      className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs font-medium tabular-nums text-[var(--text-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qc-datetime"
                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                    >
                      Ubah Waktu
                    </label>
                    <input
                      id="qc-datetime"
                      name="dateTime"
                      type="datetime-local"
                      value={dateTimeLocal}
                      onChange={(e) => setDateTimeLocal(e.target.value)}
                      className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="qc-notes"
                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                  >
                    Catatan
                  </label>
                  <input
                    id="qc-notes"
                    name="notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan tambahan..."
                    className="w-full rounded-xl px-3 min-h-[40px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* Clean Summary + Action */}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
            <div>
              <p className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                {formatRupiah(preview.grossTotal)}
              </p>
              <p className="text-[11px] tabular-nums text-[var(--accent-gold-text)]">
                Hak Capster: {formatRupiah(preview.capsterRights)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
              >
                {submitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </form>
      )}
    </NativeDialog>
  );
}
