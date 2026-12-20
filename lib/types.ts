export type UserRole = 'owner' | 'capster';

export type PaymentMethod = 'cash' | 'qris' | 'transfer';

export type ThemeMode = 'dark' | 'light';

export type ExpenseCategory =
  | 'Listrik & Air'
  | 'Gaji & Upah'
  | 'Bonus Capster'
  | 'Inventaris & Alat'
  | 'Sewa Tempat'
  | 'Perlengkapan'
  | 'Transportasi'
  | 'Marketing'
  | 'Operasional'
  | 'Lainnya';

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  password: string;
  role: UserRole;
  phone?: string;
  commissionPercent: number;
  isActive: boolean;
  specialty?: string;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  durationMinutes: number;
  /** Jika null, komisi mengikuti persentase default capster. */
  commissionPercentOverride: number | null;
  isActive: boolean;
  createdAt: string;
}

export interface Transaction {
  id: string;
  date: string;
  capsterId: string;
  capsterNameSnapshot: string;
  serviceId: string;
  serviceNameSnapshot: string;
  customerName?: string;
  location?: string;
  servicePrice: number;
  /** 100% hak capster */
  callFee: number;
  /** 100% hak capster */
  tips: number;
  paymentMethod: PaymentMethod;
  /** Snapshot persentase komisi saat transaksi dicatat */
  commissionPercentSnapshot: number;
  commissionSourceSnapshot: 'service' | 'capster';
  commissionAmount: number;
  capsterTotalRights: number;
  ownerShareAmount: number;
  grossTotal: number;
  notes?: string;
  settlementId: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  createdByUserId: string;
  createdAt: string;
}

export interface Kasbon {
  id: string;
  date: string;
  capsterId: string;
  capsterNameSnapshot: string;
  amount: number;
  notes?: string;
  settlementId: string | null;
  createdByUserId: string;
  createdAt: string;
}

export type SettlementDirection =
  | 'owner_to_capster'
  | 'capster_to_owner'
  | 'balanced';

export interface SettlementRecord {
  id: string;
  settledAt: string;
  periodStart?: string;
  periodEnd?: string;
  capsterId: string;
  capsterNameSnapshot: string;
  transactionCount: number;
  totalServicePrice: number;
  totalCommission: number;
  totalCallFee: number;
  totalTips: number;
  totalCapsterRights: number;
  totalCashInHand: number;
  totalKasbon: number;
  netBalance: number;
  direction: SettlementDirection;
  transactionIds: string[];
  kasbonIds: string[];
  notes?: string;
  settledByUserId: string;
}

export interface IncomeAllocationConfig {
  sewaPercent: number;
  gajiBonusPercent: number;
  listrikOperasionalPercent: number;
  inventarisPerlengkapanPercent: number;
}

export interface RecurringExpenseTemplate {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  isActive: boolean;
  createdAt: string;
}

export interface BarbershopDatabase {
  version: number;
  exportedAt?: string;
  users: UserAccount[];
  services: ServiceItem[];
  transactions: Transaction[];
  expenses: Expense[];
  kasbons: Kasbon[];
  settlements: SettlementRecord[];
  allocationConfig?: IncomeAllocationConfig;
  recurringTemplates?: RecurringExpenseTemplate[];
}

export interface CapsterSettlementPreview {
  capster: UserAccount;
  transactions: Transaction[];
  kasbons: Kasbon[];
  transactionCount: number;
  totalServicePrice: number;
  totalCommission: number;
  totalCallFee: number;
  totalTips: number;
  totalCapsterRights: number;
  totalCashInHand: number;
  totalNonCashGross: number;
  totalKasbon: number;
  netBalance: number;
  direction: SettlementDirection;
}
