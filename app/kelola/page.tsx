'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Edit3, Lock, Plus, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AppContext';
import { NativeDialog } from '@/components/NativeDialog';
import { repository } from '@/lib/repository';
import {
  formatNumberInput,
  formatRupiah,
  parseRupiahInput,
} from '@/lib/format';
import type { ServiceItem, UserAccount } from '@/lib/types';

type KelolaTab = 'capster' | 'service';

export default function KelolaPage() {
  const { user, dataRevision, notifyDataChanged } = useAppContext();
  const isOwner = user?.role === 'owner';

  const [tab, setTab] = useState<KelolaTab>('capster');
  const [capsters, setCapsters] = useState<UserAccount[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Capster modal state
  const [capsterDialogOpen, setCapsterDialogOpen] = useState(false);
  const [editingCapster, setEditingCapster] = useState<UserAccount | null>(null);
  const [capName, setCapName] = useState('');
  const [capUsername, setCapUsername] = useState('');
  const [capPassword, setCapPassword] = useState('');
  const [capPhone, setCapPhone] = useState('');
  const [capSpecialty, setCapSpecialty] = useState('');
  const [capCommission, setCapCommission] = useState(50);
  const [capError, setCapError] = useState('');
  const [savingCapster, setSavingCapster] = useState(false);

  // Service modal state
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [srvName, setSrvName] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvPrice, setSrvPrice] = useState(75000);
  const [srvDuration, setSrvDuration] = useState(45);
  const [srvCommissionMode, setSrvCommissionMode] = useState<'capster' | 'custom'>(
    'capster'
  );
  const [srvCustomCommission, setSrvCustomCommission] = useState(50);
  const [srvError, setSrvError] = useState('');
  const [savingService, setSavingService] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [capList, srvList] = await Promise.all([
        repository.getCapsters(true),
        repository.getServices(true),
      ]);
      setCapsters(capList);
      setServices(srvList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOwner) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [isOwner, loadData, dataRevision]);

  const openNewCapster = () => {
    setEditingCapster(null);
    setCapName('');
    setCapUsername('');
    setCapPassword('capster123');
    setCapPhone('');
    setCapSpecialty('');
    setCapCommission(50);
    setCapError('');
    setCapsterDialogOpen(true);
  };

  const openEditCapster = (cap: UserAccount) => {
    setEditingCapster(cap);
    setCapName(cap.name);
    setCapUsername(cap.username);
    setCapPassword('');
    setCapPhone(cap.phone ?? '');
    setCapSpecialty(cap.specialty ?? '');
    setCapCommission(cap.commissionPercent);
    setCapError('');
    setCapsterDialogOpen(true);
  };

  const handleSaveCapster = async (e: React.FormEvent) => {
    e.preventDefault();
    setCapError('');
    setSavingCapster(true);
    try {
      if (editingCapster) {
        await repository.updateCapster(editingCapster.id, {
          name: capName,
          username: capUsername,
          password: capPassword || undefined,
          phone: capPhone,
          specialty: capSpecialty,
          commissionPercent: capCommission,
        });
        setFeedback(`Data capster ${capName} diperbarui.`);
      } else {
        await repository.createCapster({
          name: capName,
          username: capUsername,
          password: capPassword,
          phone: capPhone,
          specialty: capSpecialty,
          commissionPercent: capCommission,
        });
        setFeedback(`Akun capster ${capName} ditambahkan.`);
      }
      setCapsterDialogOpen(false);
      notifyDataChanged();
    } catch (err) {
      setCapError(
        err instanceof Error ? err.message : 'Gagal menyimpan data capster.'
      );
    } finally {
      setSavingCapster(false);
    }
  };

  const handleToggleCapster = async (cap: UserAccount) => {
    await repository.toggleCapsterActive(cap.id, !cap.isActive);
    setFeedback(
      `${cap.name} sekarang ${!cap.isActive ? 'aktif' : 'nonaktif'}.`
    );
    notifyDataChanged();
  };

  const openNewService = () => {
    setEditingService(null);
    setSrvName('');
    setSrvDesc('');
    setSrvPrice(75000);
    setSrvDuration(45);
    setSrvCommissionMode('capster');
    setSrvCustomCommission(50);
    setSrvError('');
    setServiceDialogOpen(true);
  };

  const openEditService = (srv: ServiceItem) => {
    setEditingService(srv);
    setSrvName(srv.name);
    setSrvDesc(srv.description ?? '');
    setSrvPrice(srv.price);
    setSrvDuration(srv.durationMinutes);
    if (srv.commissionPercentOverride !== null) {
      setSrvCommissionMode('custom');
      setSrvCustomCommission(srv.commissionPercentOverride);
    } else {
      setSrvCommissionMode('capster');
      setSrvCustomCommission(50);
    }
    setSrvError('');
    setServiceDialogOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSrvError('');
    if (srvPrice <= 0) {
      setSrvError('Harga layanan harus lebih dari Rp 0.');
      return;
    }
    setSavingService(true);
    try {
      const override =
        srvCommissionMode === 'custom' ? srvCustomCommission : null;

      if (editingService) {
        await repository.updateService(editingService.id, {
          name: srvName,
          description: srvDesc,
          price: srvPrice,
          durationMinutes: srvDuration,
          commissionPercentOverride: override,
        });
        setFeedback(`Layanan "${srvName}" diperbarui.`);
      } else {
        await repository.createService({
          name: srvName,
          description: srvDesc,
          price: srvPrice,
          durationMinutes: srvDuration,
          commissionPercentOverride: override,
        });
        setFeedback(`Layanan "${srvName}" ditambahkan.`);
      }
      setServiceDialogOpen(false);
      notifyDataChanged();
    } catch (err) {
      setSrvError(
        err instanceof Error ? err.message : 'Gagal menyimpan layanan.'
      );
    } finally {
      setSavingService(false);
    }
  };

  const handleToggleService = async (srv: ServiceItem) => {
    await repository.toggleServiceActive(srv.id, !srv.isActive);
    setFeedback(
      `Layanan "${srv.name}" sekarang ${!srv.isActive ? 'aktif' : 'nonaktif'}.`
    );
    notifyDataChanged();
  };

  return (
    <AppShell>
      {!isOwner ? (
        <div className="surface-card rounded-2xl p-8 text-center space-y-4 max-w-md mx-auto mt-8">
          <div className="inline-flex w-11 h-11 rounded-2xl items-center justify-center bg-[var(--danger-soft)] text-[var(--danger-text)]">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-base font-semibold text-[var(--text-primary)]">
            Akses Khusus Owner
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Halaman pengaturan tim capster dan layanan hanya dapat diakses oleh
            Owner.
          </p>
          <Link
            href="/"
            className="gold-btn inline-flex items-center justify-center px-5 min-h-[42px] rounded-xl text-xs"
          >
            Kembali ke Beranda
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Tim & Layanan
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Atur akun capster, tarif komisi, dan daftar harga layanan.
              </p>
            </div>

            {tab === 'capster' ? (
              <button
                type="button"
                onClick={openNewCapster}
                className="gold-btn inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs shrink-0 self-start sm:self-auto"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Capster</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openNewService}
                className="gold-btn inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Layanan</span>
              </button>
            )}
          </header>

          {feedback ? (
            <div
              role="status"
              className="rounded-xl px-4 py-3 text-xs font-medium bg-[var(--bg-elevated)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30 flex items-center justify-between"
            >
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback('')}
                className="text-[11px] text-[var(--text-muted)]"
              >
                Tutup
              </button>
            </div>
          ) : null}

          {/* Minimalist Underline Tabs */}
          <div
            role="tablist"
            aria-label="Kategori tim dan layanan"
            className="flex items-center gap-6 border-b border-[var(--border-subtle)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'capster'}
              onClick={() => setTab('capster')}
              className={`relative pb-3 text-xs sm:text-sm font-medium transition-colors ${
                tab === 'capster'
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tim Capster ({capsters.length})
              {tab === 'capster' ? (
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--accent-gold)] rounded-full"
                  aria-hidden="true"
                />
              ) : null}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'service'}
              onClick={() => setTab('service')}
              className={`relative pb-3 text-xs sm:text-sm font-medium transition-colors ${
                tab === 'service'
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Layanan & Harga ({services.length})
              {tab === 'service' ? (
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--accent-gold)] rounded-full"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          </div>

          {loading ? (
            <div className="surface-card rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
              Memuat data...
            </div>
          ) : tab === 'capster' ? (
            <div className="surface-card rounded-2xl overflow-hidden">
              <ul className="divide-y divide-[var(--border-subtle)]">
                {capsters.map((cap) => (
                  <li
                    key={cap.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      !cap.isActive ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {cap.name}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            cap.isActive
                              ? 'bg-[var(--success-soft)] text-[var(--success-text)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                          }`}
                        >
                          {cap.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        @{cap.username}
                        {cap.specialty ? ` • ${cap.specialty}` : ''}
                        {cap.phone ? ` • WA ${cap.phone}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="px-3 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold tabular-nums text-[var(--accent-gold-text)]">
                        Komisi {cap.commissionPercent}%
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditCapster(cap)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleCapster(cap)}
                        className={`px-3 min-h-[38px] rounded-lg border text-xs font-medium ${
                          cap.isActive
                            ? 'border-[var(--border-subtle)] text-[var(--danger-text)] hover:bg-[var(--danger-soft)]'
                            : 'border-[var(--border-subtle)] text-[var(--success-text)] hover:bg-[var(--success-soft)]'
                        }`}
                      >
                        {cap.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="surface-card rounded-2xl overflow-hidden">
              <ul className="divide-y divide-[var(--border-subtle)]">
                {services.map((srv) => (
                  <li
                    key={srv.id}
                    className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      !srv.isActive ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {srv.name}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            srv.isActive
                              ? 'bg-[var(--success-soft)] text-[var(--success-text)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                          }`}
                        >
                          {srv.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {srv.durationMinutes} menit •{' '}
                        {srv.commissionPercentOverride !== null
                          ? `Komisi khusus ${srv.commissionPercentOverride}%`
                          : 'Ikut tarif capster'}
                        {srv.description ? ` • ${srv.description}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="text-sm font-semibold tabular-nums text-[var(--accent-gold-text)] mr-1">
                        {formatRupiah(srv.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditService(srv)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleService(srv)}
                        className={`px-3 min-h-[38px] rounded-lg border text-xs font-medium ${
                          srv.isActive
                            ? 'border-[var(--border-subtle)] text-[var(--danger-text)] hover:bg-[var(--danger-soft)]'
                            : 'border-[var(--border-subtle)] text-[var(--success-text)] hover:bg-[var(--success-soft)]'
                        }`}
                      >
                        {srv.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Capster Modal */}
      <NativeDialog
        open={capsterDialogOpen}
        onClose={() => setCapsterDialogOpen(false)}
        title={editingCapster ? 'Edit Capster' : 'Tambah Capster'}
        subtitle="Atur akun login, nomor WhatsApp, dan tarif komisi default."
      >
        <form onSubmit={handleSaveCapster} className="space-y-3.5">
          {capError ? (
            <div
              role="alert"
              className="rounded-xl px-4 py-3 text-xs bg-[var(--danger-soft)] text-[var(--danger-text)]"
            >
              {capError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cap-name"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Nama Lengkap
              </label>
              <input
                id="cap-name"
                type="text"
                required
                autoFocus
                value={capName}
                onChange={(e) => setCapName(e.target.value)}
                placeholder="Bima Nugraha"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="cap-user"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Username
              </label>
              <input
                id="cap-user"
                type="text"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={capUsername}
                onChange={(e) => setCapUsername(e.target.value)}
                placeholder="bima"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cap-pass"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                {editingCapster ? 'Password Baru (Opsional)' : 'Password'}
              </label>
              <input
                id="cap-pass"
                type="text"
                required={!editingCapster}
                value={capPassword}
                onChange={(e) => setCapPassword(e.target.value)}
                placeholder={editingCapster ? 'Kosongkan jika tetap' : 'capster123'}
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="cap-comm"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Komisi Default (%)
              </label>
              <input
                id="cap-comm"
                type="number"
                min={0}
                max={100}
                required
                value={capCommission}
                onChange={(e) =>
                  setCapCommission(Number.parseInt(e.target.value, 10) || 0)
                }
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cap-phone"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                No. WhatsApp
              </label>
              <input
                id="cap-phone"
                type="tel"
                value={capPhone}
                onChange={(e) => setCapPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="cap-spec"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Spesialisasi
              </label>
              <input
                id="cap-spec"
                type="text"
                value={capSpecialty}
                onChange={(e) => setCapSpecialty(e.target.value)}
                placeholder="Fade, Crop, Beard"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCapsterDialogOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCapster}
              className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
            >
              {savingCapster ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Service Modal */}
      <NativeDialog
        open={serviceDialogOpen}
        onClose={() => setServiceDialogOpen(false)}
        title={editingService ? 'Edit Layanan' : 'Tambah Layanan'}
        subtitle="Atur harga dan tarif komisi layanan."
      >
        <form onSubmit={handleSaveService} className="space-y-3.5">
          {srvError ? (
            <div
              role="alert"
              className="rounded-xl px-4 py-3 text-xs bg-[var(--danger-soft)] text-[var(--danger-text)]"
            >
              {srvError}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="srv-name"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1"
            >
              Nama Layanan
            </label>
            <input
              id="srv-name"
              type="text"
              required
              autoFocus
              value={srvName}
              onChange={(e) => setSrvName(e.target.value)}
              placeholder="Contoh: Hair Coloring"
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="srv-price"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Harga (Rp)
              </label>
              <input
                id="srv-price"
                type="text"
                inputMode="numeric"
                required
                value={formatNumberInput(srvPrice)}
                onChange={(e) => setSrvPrice(parseRupiahInput(e.target.value))}
                placeholder="75.000"
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="srv-dur"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Durasi (Menit)
              </label>
              <input
                id="srv-dur"
                type="number"
                min={10}
                max={240}
                value={srvDuration}
                onChange={(e) =>
                  setSrvDuration(Number.parseInt(e.target.value, 10) || 45)
                }
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm tabular-nums"
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-[var(--text-muted)]">
              Tarif Komisi
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              <label
                className={`cursor-pointer rounded-xl p-3 border text-xs ${
                  srvCommissionMode === 'capster'
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] font-medium text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <input
                  type="radio"
                  name="srvCommMode"
                  checked={srvCommissionMode === 'capster'}
                  onChange={() => setSrvCommissionMode('capster')}
                  className="sr-only"
                />
                <span>Ikuti Tarif Capster</span>
              </label>

              <label
                className={`cursor-pointer rounded-xl p-3 border text-xs ${
                  srvCommissionMode === 'custom'
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-gold)] font-medium text-[var(--text-primary)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <input
                  type="radio"
                  name="srvCommMode"
                  checked={srvCommissionMode === 'custom'}
                  onChange={() => setSrvCommissionMode('custom')}
                  className="sr-only"
                />
                <span>Tarif Khusus Layanan</span>
              </label>
            </div>
          </fieldset>

          {srvCommissionMode === 'custom' ? (
            <div>
              <label
                htmlFor="srv-comm"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1"
              >
                Persentase Khusus (%)
              </label>
              <input
                id="srv-comm"
                type="number"
                min={0}
                max={100}
                required
                value={srvCustomCommission}
                onChange={(e) =>
                  setSrvCustomCommission(
                    Number.parseInt(e.target.value, 10) || 0
                  )
                }
                className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm font-semibold tabular-nums"
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="srv-desc"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1"
            >
              Deskripsi Singkat
            </label>
            <input
              id="srv-desc"
              type="text"
              value={srvDesc}
              onChange={(e) => setSrvDesc(e.target.value)}
              placeholder="Keterangan layanan..."
              className="w-full rounded-xl px-3.5 min-h-[44px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setServiceDialogOpen(false)}
              className="px-4 min-h-[42px] rounded-xl border border-[var(--border-subtle)] text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingService}
              className="gold-btn px-5 min-h-[42px] rounded-xl text-xs disabled:opacity-60"
            >
              {savingService ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </AppShell>
  );
}
