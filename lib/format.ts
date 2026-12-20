import type { CapsterSettlementPreview, SettlementRecord } from './types';

const idNumberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = idNumberFormatter.format(Math.abs(rounded));
  if (rounded < 0) {
    return `-Rp ${absFormatted}`;
  }
  return `Rp ${absFormatted}`;
}

export function formatNumberInput(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '';
  return idNumberFormatter.format(Math.round(value));
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalMonthKey(isoOrDate: string | Date = new Date()): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getMonthDateRange(monthKey: string): {
  start: string;
  end: string;
} {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return { start: '', end: '' };
  const start = `${yStr}-${mStr}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return monthKey;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(y, m - 1, 1));
}

export function toLocalDateTimeInputValue(isoOrDate: string | Date = new Date()): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function isIsoWithinDateRange(
  iso: string,
  startDateKey: string,
  endDateKey: string
): boolean {
  const key = toLocalDateKey(iso);
  if (!key) return false;
  if (startDateKey && key < startDateKey) return false;
  if (endDateKey && key > endDateKey) return false;
  return true;
}

export function normalizeWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildSettlementWhatsAppUrl(
  preview: Pick<
    CapsterSettlementPreview,
    | 'transactionCount'
    | 'totalServicePrice'
    | 'totalCommission'
    | 'totalCallFee'
    | 'totalTips'
    | 'totalCapsterRights'
    | 'totalCashInHand'
    | 'totalKasbon'
    | 'netBalance'
    | 'direction'
  > & {
    capsterName: string;
    capsterPhone?: string;
    periodLabel?: string;
  }
): string {
  const statusLine =
    preview.direction === 'owner_to_capster'
      ? `✅ *Owner Transfer ke Capster:* ${formatRupiah(preview.netBalance)}`
      : preview.direction === 'capster_to_owner'
        ? `🔄 *Capster Setor ke Owner:* ${formatRupiah(Math.abs(preview.netBalance))}`
        : `⚖️ *Saldo Impas (Lunas):* Rp 0`;

  const lines = [
    `*REKAP TUTUP BUKU — BAYANG BARBERSHOP PANGGILAN*`,
    `_"Anywhere You Are" (Est. 2024)_`,
    ``,
    `👤 *Capster:* ${preview.capsterName}`,
    preview.periodLabel ? `📅 *Periode:* ${preview.periodLabel}` : null,
    `✂️ *Total Layanan:* ${preview.transactionCount} transaksi`,
    ``,
    `*Rincian Hak Capster:*`,
    `• Komisi Layanan: ${formatRupiah(preview.totalCommission)}`,
    `• Ongkos Panggilan (100%): ${formatRupiah(preview.totalCallFee)}`,
    `• Tips Pelanggan (100%): ${formatRupiah(preview.totalTips)}`,
    `• *Total Hak Capster:* ${formatRupiah(preview.totalCapsterRights)}`,
    ``,
    `*Pengurang:*`,
    `• Uang Cash di Tangan: -${formatRupiah(preview.totalCashInHand)}`,
    `• Potongan Kasbon: -${formatRupiah(preview.totalKasbon)}`,
    ``,
    `━━━━━━━━━━━━━━━━━━`,
    statusLine,
    `━━━━━━━━━━━━━━━━━━`,
    `Terima kasih atas kerja kerasnya! 💈✨`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const phone = normalizeWhatsAppPhone(preview.capsterPhone);
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(lines)}`;
}

export function buildRecordWhatsAppUrl(
  record: SettlementRecord,
  capsterPhone?: string
): string {
  return buildSettlementWhatsAppUrl({
    capsterName: record.capsterNameSnapshot,
    capsterPhone,
    periodLabel: `Tutup Buku ${formatDateTime(record.settledAt)}`,
    transactionCount: record.transactionCount,
    totalServicePrice: record.totalServicePrice,
    totalCommission: record.totalCommission,
    totalCallFee: record.totalCallFee,
    totalTips: record.totalTips,
    totalCapsterRights: record.totalCapsterRights,
    totalCashInHand: record.totalCashInHand,
    totalKasbon: record.totalKasbon,
    netBalance: record.netBalance,
    direction: record.direction,
  });
}
