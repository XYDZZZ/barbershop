import type {
  BarbershopDatabase,
  CapsterSettlementPreview,
  Expense,
  ExpenseCategory,
  IncomeAllocationConfig,
  Kasbon,
  PaymentMethod,
  RecurringExpenseTemplate,
  ServiceItem,
  SettlementDirection,
  SettlementRecord,
  ThemeMode,
  Transaction,
  UserAccount,
} from './types';

export const DEFAULT_ALLOCATION_CONFIG: IncomeAllocationConfig = {
  sewaPercent: 25,
  gajiBonusPercent: 25,
  listrikOperasionalPercent: 15,
  inventarisPerlengkapanPercent: 15,
};

export function createDefaultRecurringTemplates(): RecurringExpenseTemplate[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'tpl_sewa',
      category: 'Sewa Tempat',
      description: 'Sewa Basecamp / Ruko Bulanan',
      amount: 1500000,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: 'tpl_listrik',
      category: 'Listrik & Air',
      description: 'Token Listrik & Tagihan Air',
      amount: 250000,
      isActive: true,
      createdAt: nowIso,
    },
    {
      id: 'tpl_gaji',
      category: 'Gaji & Upah',
      description: 'Gaji Staff / Admin Bulanan',
      amount: 1000000,
      isActive: true,
      createdAt: nowIso,
    },
  ];
}

const DB_STORAGE_KEY = 'bayang_barbershop_db_v1';
const SESSION_STORAGE_KEY = 'bayang_barbershop_session_v1';
const THEME_STORAGE_KEY = 'bayang_barbershop_theme_v1';
const CURRENT_DB_VERSION = 1;

export interface CreateCapsterInput {
  name: string;
  username: string;
  password: string;
  phone?: string;
  commissionPercent: number;
  specialty?: string;
  isActive?: boolean;
}

export interface UpdateCapsterInput {
  name?: string;
  username?: string;
  password?: string;
  phone?: string;
  commissionPercent?: number;
  specialty?: string;
  isActive?: boolean;
}

export interface CreateServiceInput {
  name: string;
  description?: string;
  price: number;
  durationMinutes?: number;
  commissionPercentOverride: number | null;
  isActive?: boolean;
}

export interface UpdateServiceInput {
  name?: string;
  description?: string;
  price?: number;
  durationMinutes?: number;
  commissionPercentOverride?: number | null;
  isActive?: boolean;
}

export interface CreateTransactionInput {
  date?: string;
  capsterId: string;
  serviceId: string;
  customerName?: string;
  location?: string;
  servicePrice: number;
  callFee: number;
  tips: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  createdByUserId: string;
}

export interface TransactionFilter {
  capsterId?: string;
  paymentMethod?: PaymentMethod;
  startDate?: string;
  endDate?: string;
  onlyUnsettled?: boolean;
}

export interface DateRangeFilter {
  startDate?: string;
  endDate?: string;
}

export interface KasbonFilter extends DateRangeFilter {
  capsterId?: string;
  onlyUnsettled?: boolean;
}

export interface CreateExpenseInput {
  date?: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  createdByUserId: string;
}

export interface UpdateExpenseInput {
  date?: string;
  category?: ExpenseCategory;
  description?: string;
  amount?: number;
}

export interface CreateKasbonInput {
  date?: string;
  capsterId: string;
  amount: number;
  notes?: string;
  createdByUserId: string;
}

export interface CreateSettlementInput {
  capsterId: string;
  settledByUserId: string;
  notes?: string;
}

export interface IBarbershopRepository {
  // Auth & Session
  getSessionUser(): Promise<UserAccount | null>;
  getDemoUsers(): Promise<UserAccount[]>;
  login(username: string, password: string): Promise<UserAccount>;
  quickLogin(userId: string): Promise<UserAccount>;
  logout(): Promise<void>;

  // Users / Capsters
  getUsers(): Promise<UserAccount[]>;
  getCapsters(includeInactive?: boolean): Promise<UserAccount[]>;
  createCapster(input: CreateCapsterInput): Promise<UserAccount>;
  updateCapster(id: string, patch: UpdateCapsterInput): Promise<UserAccount>;
  toggleCapsterActive(id: string, isActive: boolean): Promise<UserAccount>;

  // Services
  getServices(includeInactive?: boolean): Promise<ServiceItem[]>;
  createService(input: CreateServiceInput): Promise<ServiceItem>;
  updateService(id: string, patch: UpdateServiceInput): Promise<ServiceItem>;
  toggleServiceActive(id: string, isActive: boolean): Promise<ServiceItem>;

  // Transactions
  getTransactions(filter?: TransactionFilter): Promise<Transaction[]>;
  createTransaction(input: CreateTransactionInput): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;

  // Expenses & Recurring Templates
  getExpenses(filter?: DateRangeFilter): Promise<Expense[]>;
  createExpense(input: CreateExpenseInput): Promise<Expense>;
  updateExpense(id: string, patch: UpdateExpenseInput): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;
  getRecurringTemplates(): Promise<RecurringExpenseTemplate[]>;
  createRecurringTemplate(input: {
    category: ExpenseCategory;
    description: string;
    amount: number;
  }): Promise<RecurringExpenseTemplate>;
  updateRecurringTemplate(
    id: string,
    patch: {
      category?: ExpenseCategory;
      description?: string;
      amount?: number;
      isActive?: boolean;
    }
  ): Promise<RecurringExpenseTemplate>;
  deleteRecurringTemplate(id: string): Promise<void>;
  applyRecurringTemplates(
    templateIds: string[],
    dateIso: string,
    createdByUserId: string
  ): Promise<Expense[]>;

  // Kasbon
  getKasbons(filter?: KasbonFilter): Promise<Kasbon[]>;
  createKasbon(input: CreateKasbonInput): Promise<Kasbon>;
  deleteKasbon(id: string): Promise<void>;

  // Tutup Buku / Settlement
  getSettlementPreviews(): Promise<CapsterSettlementPreview[]>;
  getSettlements(capsterId?: string): Promise<SettlementRecord[]>;
  createSettlement(input: CreateSettlementInput): Promise<SettlementRecord>;

  // Backup & Restore & Theme & Allocation
  exportDatabase(): Promise<BarbershopDatabase>;
  importDatabase(payload: unknown): Promise<BarbershopDatabase>;
  resetToDemoData(): Promise<BarbershopDatabase>;
  getThemePreference(): Promise<ThemeMode>;
  setThemePreference(theme: ThemeMode): Promise<void>;
  getAllocationConfig(): Promise<IncomeAllocationConfig>;
  saveAllocationConfig(
    config: IncomeAllocationConfig
  ): Promise<IncomeAllocationConfig>;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function daysAgoIso(daysAgo: number, hour: number, minute: number): string {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute,
    0,
    0
  );
  return target.toISOString();
}

function localDateKeyFromIso(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function matchesDateRange(iso: string, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  const key = localDateKeyFromIso(iso);
  if (!key) return false;
  if (startDate && key < startDate) return false;
  if (endDate && key > endDate) return false;
  return true;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function sanitizeMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function computeDirection(netBalance: number): SettlementDirection {
  if (netBalance > 0) return 'owner_to_capster';
  if (netBalance < 0) return 'capster_to_owner';
  return 'balanced';
}

function buildTransactionRecord(
  input: CreateTransactionInput,
  capster: UserAccount,
  service: ServiceItem,
  idOverride?: string
): Transaction {
  const servicePrice = sanitizeMoney(input.servicePrice);
  const callFee = sanitizeMoney(input.callFee);
  const tips = sanitizeMoney(input.tips);

  const hasServiceOverride =
    service.commissionPercentOverride !== null &&
    service.commissionPercentOverride !== undefined;

  const commissionPercentSnapshot = clampPercent(
    hasServiceOverride
      ? (service.commissionPercentOverride as number)
      : capster.commissionPercent
  );
  const commissionSourceSnapshot: 'service' | 'capster' = hasServiceOverride
    ? 'service'
    : 'capster';

  const commissionAmount = Math.round(
    (servicePrice * commissionPercentSnapshot) / 100
  );
  const capsterTotalRights = commissionAmount + callFee + tips;
  const ownerShareAmount = servicePrice - commissionAmount;
  const grossTotal = servicePrice + callFee + tips;
  const nowIso = new Date().toISOString();

  return {
    id: idOverride ?? generateId('trx'),
    date: input.date || nowIso,
    capsterId: capster.id,
    capsterNameSnapshot: capster.name,
    serviceId: service.id,
    serviceNameSnapshot: service.name,
    customerName: input.customerName?.trim() || undefined,
    location: input.location?.trim() || undefined,
    servicePrice,
    callFee,
    tips,
    paymentMethod: input.paymentMethod,
    commissionPercentSnapshot,
    commissionSourceSnapshot,
    commissionAmount,
    capsterTotalRights,
    ownerShareAmount,
    grossTotal,
    notes: input.notes?.trim() || undefined,
    settlementId: null,
    createdByUserId: input.createdByUserId,
    createdAt: nowIso,
  };
}

export function createSeedDatabase(): BarbershopDatabase {
  const users: UserAccount[] = [
    {
      id: 'usr_owner',
      name: 'Bayang Owner',
      username: 'owner',
      password: 'owner123',
      role: 'owner',
      phone: '628118899001',
      commissionPercent: 0,
      isActive: true,
      specialty: 'Owner & Manajemen Operasional',
      createdAt: daysAgoIso(30, 9, 0),
    },
    {
      id: 'usr_raka',
      name: 'Raka Pratama',
      username: 'raka',
      password: 'capster123',
      role: 'capster',
      phone: '6281290011223',
      commissionPercent: 50,
      isActive: true,
      specialty: 'Skin Fade & Classic Taper',
      createdAt: daysAgoIso(25, 10, 0),
    },
    {
      id: 'usr_dimas',
      name: 'Dimas Saputra',
      username: 'dimas',
      password: 'capster123',
      role: 'capster',
      phone: '6281377889900',
      commissionPercent: 55,
      isActive: true,
      specialty: 'French Crop, Beard & Styling',
      createdAt: daysAgoIso(20, 10, 30),
    },
  ];

  const services: ServiceItem[] = [
    {
      id: 'srv_signature',
      name: 'Signature Home Cut',
      description: 'Potong rambut presisi + styling rapi di lokasi pelanggan',
      price: 75000,
      durationMinutes: 45,
      commissionPercentOverride: null,
      isActive: true,
      createdAt: daysAgoIso(30, 9, 0),
    },
    {
      id: 'srv_beard',
      name: 'Cut + Beard Grooming',
      description: 'Paket potong rambut lengkap dengan cukur & rapikan jenggot',
      price: 100000,
      durationMinutes: 60,
      commissionPercentOverride: null,
      isActive: true,
      createdAt: daysAgoIso(30, 9, 5),
    },
    {
      id: 'srv_kids',
      name: 'Kids Home Haircut',
      description: 'Cukur rambut anak nyaman di rumah (komisi layanan tetap 50%)',
      price: 60000,
      durationMinutes: 35,
      commissionPercentOverride: 50,
      isActive: true,
      createdAt: daysAgoIso(30, 9, 10),
    },
    {
      id: 'srv_vip',
      name: 'VIP Executive Package',
      description: 'Haircut + hot towel + pijat relaksasi + hair tonic (komisi layanan 60%)',
      price: 140000,
      durationMinutes: 75,
      commissionPercentOverride: 60,
      isActive: true,
      createdAt: daysAgoIso(30, 9, 15),
    },
  ];

  const raka = users[1];
  const dimas = users[2];
  const [sigCut, cutBeard, kidsCut, vipPkg] = services;

  const transactions: Transaction[] = [
    buildTransactionRecord(
      {
        date: daysAgoIso(5, 11, 15),
        capsterId: raka.id,
        serviceId: sigCut.id,
        customerName: 'Pak Hendra',
        location: 'Apartemen Kemang Village',
        servicePrice: 75000,
        callFee: 20000,
        tips: 10000,
        paymentMethod: 'qris',
        createdByUserId: raka.id,
      },
      raka,
      sigCut,
      'trx_seed_1'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(4, 15, 40),
        capsterId: dimas.id,
        serviceId: cutBeard.id,
        customerName: 'Mas Fajar',
        location: 'Bintaro Sektor 9',
        servicePrice: 100000,
        callFee: 20000,
        tips: 10000,
        paymentMethod: 'cash',
        createdByUserId: dimas.id,
      },
      dimas,
      cutBeard,
      'trx_seed_2'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(3, 19, 10),
        capsterId: raka.id,
        serviceId: vipPkg.id,
        customerName: 'Bapak Reza',
        location: 'Pondok Indah',
        servicePrice: 140000,
        callFee: 25000,
        tips: 15000,
        paymentMethod: 'transfer',
        notes: 'Request mid fade + tonic dingin',
        createdByUserId: raka.id,
      },
      raka,
      vipPkg,
      'trx_seed_3'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(2, 13, 20),
        capsterId: dimas.id,
        serviceId: kidsCut.id,
        customerName: 'Adik Rafa',
        location: 'Cipete Selatan',
        servicePrice: 60000,
        callFee: 15000,
        tips: 5000,
        paymentMethod: 'cash',
        createdByUserId: dimas.id,
      },
      dimas,
      kidsCut,
      'trx_seed_4'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(1, 14, 0),
        capsterId: raka.id,
        serviceId: cutBeard.id,
        customerName: 'Kak Bima',
        location: 'Senopati',
        servicePrice: 100000,
        callFee: 15000,
        tips: 0,
        paymentMethod: 'cash',
        createdByUserId: raka.id,
      },
      raka,
      cutBeard,
      'trx_seed_5'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(1, 17, 30),
        capsterId: dimas.id,
        serviceId: sigCut.id,
        customerName: 'Mas Bagas',
        location: 'Tebet Timur',
        servicePrice: 75000,
        callFee: 15000,
        tips: 0,
        paymentMethod: 'cash',
        createdByUserId: dimas.id,
      },
      dimas,
      sigCut,
      'trx_seed_6'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(0, 10, 45),
        capsterId: raka.id,
        serviceId: sigCut.id,
        customerName: 'Om Andre',
        location: 'Menteng',
        servicePrice: 75000,
        callFee: 20000,
        tips: 10000,
        paymentMethod: 'qris',
        createdByUserId: raka.id,
      },
      raka,
      sigCut,
      'trx_seed_7'
    ),
    buildTransactionRecord(
      {
        date: daysAgoIso(0, 14, 30),
        capsterId: dimas.id,
        serviceId: vipPkg.id,
        customerName: 'Bapak Surya',
        location: 'BSD City',
        servicePrice: 140000,
        callFee: 20000,
        tips: 15000,
        paymentMethod: 'transfer',
        createdByUserId: dimas.id,
      },
      dimas,
      vipPkg,
      'trx_seed_8'
    ),
  ];

  const expenses: Expense[] = [
    {
      id: 'exp_seed_1',
      date: daysAgoIso(4, 10, 0),
      category: 'Perlengkapan',
      description: 'Restock razor blade, neck paper & hair tonic',
      amount: 90000,
      createdByUserId: 'usr_owner',
      createdAt: daysAgoIso(4, 10, 0),
    },
    {
      id: 'exp_seed_2',
      date: daysAgoIso(2, 16, 0),
      category: 'Marketing',
      description: 'Promosi Instagram lokal area Jakarta Selatan',
      amount: 75000,
      createdByUserId: 'usr_owner',
      createdAt: daysAgoIso(2, 16, 0),
    },
    {
      id: 'exp_seed_3',
      date: daysAgoIso(1, 9, 30),
      category: 'Listrik & Air',
      description: 'Token listrik & laundry cape barbershop',
      amount: 50000,
      createdByUserId: 'usr_owner',
      createdAt: daysAgoIso(1, 9, 30),
    },
  ];

  const kasbons: Kasbon[] = [
    {
      id: 'ksb_seed_1',
      date: daysAgoIso(2, 11, 0),
      capsterId: raka.id,
      capsterNameSnapshot: raka.name,
      amount: 50000,
      notes: 'Uang bensin & operasional panggilan luar area',
      settlementId: null,
      createdByUserId: 'usr_owner',
      createdAt: daysAgoIso(2, 11, 0),
    },
    {
      id: 'ksb_seed_2',
      date: daysAgoIso(1, 12, 15),
      capsterId: dimas.id,
      capsterNameSnapshot: dimas.name,
      amount: 100000,
      notes: 'Kasbon mingguan keperluan pribadi',
      settlementId: null,
      createdByUserId: 'usr_owner',
      createdAt: daysAgoIso(1, 12, 15),
    },
  ];

  return {
    version: CURRENT_DB_VERSION,
    users,
    services,
    transactions,
    expenses,
    kasbons,
    settlements: [],
    allocationConfig: { ...DEFAULT_ALLOCATION_CONFIG },
    recurringTemplates: createDefaultRecurringTemplates(),
  };
}

class LocalStorageBarbershopRepository implements IBarbershopRepository {
  private memoryFallback: BarbershopDatabase | null = null;
  private sessionFallback: string | null = null;
  private themeFallback: ThemeMode = 'dark';

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  private readDatabase(): BarbershopDatabase {
    if (!this.isBrowser()) {
      if (!this.memoryFallback) {
        this.memoryFallback = createSeedDatabase();
      }
      return structuredClone(this.memoryFallback);
    }

    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) {
        const seed = createSeedDatabase();
        this.writeDatabase(seed);
        return structuredClone(seed);
      }
      const parsed = JSON.parse(raw) as Partial<BarbershopDatabase>;
      if (
        !parsed ||
        !Array.isArray(parsed.users) ||
        !Array.isArray(parsed.services) ||
        !Array.isArray(parsed.transactions)
      ) {
        const seed = createSeedDatabase();
        this.writeDatabase(seed);
        return structuredClone(seed);
      }
      return {
        version: typeof parsed.version === 'number' ? parsed.version : CURRENT_DB_VERSION,
        users: parsed.users,
        services: parsed.services,
        transactions: parsed.transactions,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        kasbons: Array.isArray(parsed.kasbons) ? parsed.kasbons : [],
        settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
        allocationConfig: parsed.allocationConfig ?? {
          ...DEFAULT_ALLOCATION_CONFIG,
        },
        recurringTemplates: Array.isArray(parsed.recurringTemplates)
          ? parsed.recurringTemplates
          : createDefaultRecurringTemplates(),
      };
    } catch {
      const seed = createSeedDatabase();
      this.writeDatabase(seed);
      return structuredClone(seed);
    }
  }

  private writeDatabase(db: BarbershopDatabase): void {
    this.memoryFallback = structuredClone(db);
    if (!this.isBrowser()) return;
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota exceptions gracefully
    }
  }

  async getSessionUser(): Promise<UserAccount | null> {
    const db = this.readDatabase();
    let userId: string | null = this.sessionFallback;

    if (this.isBrowser()) {
      try {
        userId = window.localStorage.getItem(SESSION_STORAGE_KEY);
      } catch {
        userId = this.sessionFallback;
      }
    }

    if (!userId) return null;
    const found = db.users.find((u) => u.id === userId);
    if (!found || !found.isActive) {
      await this.logout();
      return null;
    }
    return found;
  }

  async getDemoUsers(): Promise<UserAccount[]> {
    const db = this.readDatabase();
    return db.users.filter((u) => u.isActive);
  }

  async login(username: string, password: string): Promise<UserAccount> {
    const db = this.readDatabase();
    const normalized = username.trim().toLowerCase();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === normalized && u.password === password
    );

    if (!user) {
      throw new Error('Username atau password salah. Gunakan akun demo atau Quick Login.');
    }
    if (!user.isActive) {
      throw new Error('Akun ini sedang dinonaktifkan oleh Owner.');
    }

    this.sessionFallback = user.id;
    if (this.isBrowser()) {
      try {
        window.localStorage.setItem(SESSION_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
    }
    return user;
  }

  async quickLogin(userId: string): Promise<UserAccount> {
    const db = this.readDatabase();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      throw new Error('Akun demo tidak ditemukan.');
    }
    if (!user.isActive) {
      throw new Error('Akun capster ini sedang nonaktif.');
    }

    this.sessionFallback = user.id;
    if (this.isBrowser()) {
      try {
        window.localStorage.setItem(SESSION_STORAGE_KEY, user.id);
      } catch {
        // ignore
      }
    }
    return user;
  }

  async logout(): Promise<void> {
    this.sessionFallback = null;
    if (!this.isBrowser()) return;
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  async getUsers(): Promise<UserAccount[]> {
    const db = this.readDatabase();
    return db.users;
  }

  async getCapsters(includeInactive = true): Promise<UserAccount[]> {
    const db = this.readDatabase();
    return db.users.filter(
      (u) => u.role === 'capster' && (includeInactive || u.isActive)
    );
  }

  async createCapster(input: CreateCapsterInput): Promise<UserAccount> {
    const db = this.readDatabase();
    const cleanUsername = input.username.trim().toLowerCase();
    if (!input.name.trim() || !cleanUsername || !input.password) {
      throw new Error('Nama, username, dan password wajib diisi.');
    }
    const exists = db.users.some(
      (u) => u.username.toLowerCase() === cleanUsername
    );
    if (exists) {
      throw new Error(`Username "${cleanUsername}" sudah digunakan.`);
    }

    const created: UserAccount = {
      id: generateId('usr'),
      name: input.name.trim(),
      username: cleanUsername,
      password: input.password,
      role: 'capster',
      phone: input.phone?.trim() || undefined,
      commissionPercent: clampPercent(input.commissionPercent),
      isActive: input.isActive ?? true,
      specialty: input.specialty?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    db.users.push(created);
    this.writeDatabase(db);
    return created;
  }

  async updateCapster(
    id: string,
    patch: UpdateCapsterInput
  ): Promise<UserAccount> {
    const db = this.readDatabase();
    const idx = db.users.findIndex((u) => u.id === id && u.role === 'capster');
    if (idx === -1) {
      throw new Error('Capster tidak ditemukan.');
    }

    if (patch.username !== undefined) {
      const cleanUsername = patch.username.trim().toLowerCase();
      if (!cleanUsername) {
        throw new Error('Username tidak boleh kosong.');
      }
      const duplicate = db.users.some(
        (u) => u.id !== id && u.username.toLowerCase() === cleanUsername
      );
      if (duplicate) {
        throw new Error(`Username "${cleanUsername}" sudah digunakan.`);
      }
      patch.username = cleanUsername;
    }

    const current = db.users[idx];
    const updated: UserAccount = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() || current.name : current.name,
      username: patch.username ?? current.username,
      password:
        patch.password !== undefined && patch.password.length > 0
          ? patch.password
          : current.password,
      phone: patch.phone !== undefined ? patch.phone.trim() || undefined : current.phone,
      commissionPercent:
        patch.commissionPercent !== undefined
          ? clampPercent(patch.commissionPercent)
          : current.commissionPercent,
      specialty:
        patch.specialty !== undefined
          ? patch.specialty.trim() || undefined
          : current.specialty,
      isActive: patch.isActive ?? current.isActive,
    };

    db.users[idx] = updated;
    this.writeDatabase(db);
    return updated;
  }

  async toggleCapsterActive(id: string, isActive: boolean): Promise<UserAccount> {
    return this.updateCapster(id, { isActive });
  }

  async getServices(includeInactive = true): Promise<ServiceItem[]> {
    const db = this.readDatabase();
    return db.services.filter((s) => includeInactive || s.isActive);
  }

  async createService(input: CreateServiceInput): Promise<ServiceItem> {
    const db = this.readDatabase();
    if (!input.name.trim()) {
      throw new Error('Nama layanan wajib diisi.');
    }
    const created: ServiceItem = {
      id: generateId('srv'),
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      price: sanitizeMoney(input.price),
      durationMinutes: Math.max(10, Math.round(input.durationMinutes ?? 45)),
      commissionPercentOverride:
        input.commissionPercentOverride === null ||
        input.commissionPercentOverride === undefined
          ? null
          : clampPercent(input.commissionPercentOverride),
      isActive: input.isActive ?? true,
      createdAt: new Date().toISOString(),
    };
    db.services.push(created);
    this.writeDatabase(db);
    return created;
  }

  async updateService(
    id: string,
    patch: UpdateServiceInput
  ): Promise<ServiceItem> {
    const db = this.readDatabase();
    const idx = db.services.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new Error('Layanan tidak ditemukan.');
    }
    const current = db.services[idx];
    const updated: ServiceItem = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() || current.name : current.name,
      description:
        patch.description !== undefined
          ? patch.description.trim() || undefined
          : current.description,
      price: patch.price !== undefined ? sanitizeMoney(patch.price) : current.price,
      durationMinutes:
        patch.durationMinutes !== undefined
          ? Math.max(10, Math.round(patch.durationMinutes))
          : current.durationMinutes,
      commissionPercentOverride:
        patch.commissionPercentOverride === undefined
          ? current.commissionPercentOverride
          : patch.commissionPercentOverride === null
            ? null
            : clampPercent(patch.commissionPercentOverride),
      isActive: patch.isActive ?? current.isActive,
    };
    db.services[idx] = updated;
    this.writeDatabase(db);
    return updated;
  }

  async toggleServiceActive(id: string, isActive: boolean): Promise<ServiceItem> {
    return this.updateService(id, { isActive });
  }

  async getTransactions(filter?: TransactionFilter): Promise<Transaction[]> {
    const db = this.readDatabase();
    return db.transactions
      .filter((t) => {
        if (filter?.capsterId && t.capsterId !== filter.capsterId) return false;
        if (filter?.paymentMethod && t.paymentMethod !== filter.paymentMethod) {
          return false;
        }
        if (filter?.onlyUnsettled && t.settlementId !== null) return false;
        if (!matchesDateRange(t.date, filter?.startDate, filter?.endDate)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async createTransaction(input: CreateTransactionInput): Promise<Transaction> {
    const db = this.readDatabase();
    const capster = db.users.find(
      (u) => u.id === input.capsterId && u.role === 'capster'
    );
    if (!capster) {
      throw new Error('Capster tidak ditemukan.');
    }
    const service = db.services.find((s) => s.id === input.serviceId);
    if (!service) {
      throw new Error('Layanan tidak ditemukan.');
    }

    const record = buildTransactionRecord(input, capster, service);
    db.transactions.unshift(record);
    this.writeDatabase(db);
    return record;
  }

  async deleteTransaction(id: string): Promise<void> {
    const db = this.readDatabase();
    const target = db.transactions.find((t) => t.id === id);
    if (!target) return;
    if (target.settlementId !== null) {
      throw new Error('Transaksi yang sudah masuk Tutup Buku tidak dapat dihapus.');
    }
    db.transactions = db.transactions.filter((t) => t.id !== id);
    this.writeDatabase(db);
  }

  async getExpenses(filter?: DateRangeFilter): Promise<Expense[]> {
    const db = this.readDatabase();
    return db.expenses
      .filter((e) => matchesDateRange(e.date, filter?.startDate, filter?.endDate))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    const db = this.readDatabase();
    if (!input.description.trim()) {
      throw new Error('Keterangan pengeluaran wajib diisi.');
    }
    const amount = sanitizeMoney(input.amount);
    if (amount <= 0) {
      throw new Error('Nominal pengeluaran harus lebih dari Rp 0.');
    }
    const nowIso = new Date().toISOString();
    const created: Expense = {
      id: generateId('exp'),
      date: input.date || nowIso,
      category: input.category,
      description: input.description.trim(),
      amount,
      createdByUserId: input.createdByUserId,
      createdAt: nowIso,
    };
    db.expenses.unshift(created);
    this.writeDatabase(db);
    return created;
  }

  async updateExpense(
    id: string,
    patch: UpdateExpenseInput
  ): Promise<Expense> {
    const db = this.readDatabase();
    const idx = db.expenses.findIndex((e) => e.id === id);
    if (idx === -1) {
      throw new Error('Catatan pengeluaran tidak ditemukan.');
    }
    const current = db.expenses[idx];
    const nextAmount =
      patch.amount !== undefined ? sanitizeMoney(patch.amount) : current.amount;
    if (nextAmount <= 0) {
      throw new Error('Nominal pengeluaran harus lebih dari Rp 0.');
    }
    const nextDesc =
      patch.description !== undefined
        ? patch.description.trim()
        : current.description;
    if (!nextDesc) {
      throw new Error('Keterangan pengeluaran wajib diisi.');
    }
    const updated: Expense = {
      ...current,
      date: patch.date ?? current.date,
      category: patch.category ?? current.category,
      description: nextDesc,
      amount: nextAmount,
    };
    db.expenses[idx] = updated;
    this.writeDatabase(db);
    return updated;
  }

  async deleteExpense(id: string): Promise<void> {
    const db = this.readDatabase();
    db.expenses = db.expenses.filter((e) => e.id !== id);
    this.writeDatabase(db);
  }

  async getKasbons(filter?: KasbonFilter): Promise<Kasbon[]> {
    const db = this.readDatabase();
    return db.kasbons
      .filter((k) => {
        if (filter?.capsterId && k.capsterId !== filter.capsterId) return false;
        if (filter?.onlyUnsettled && k.settlementId !== null) return false;
        if (!matchesDateRange(k.date, filter?.startDate, filter?.endDate)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async createKasbon(input: CreateKasbonInput): Promise<Kasbon> {
    const db = this.readDatabase();
    const capster = db.users.find(
      (u) => u.id === input.capsterId && u.role === 'capster'
    );
    if (!capster) {
      throw new Error('Capster tidak ditemukan.');
    }
    const amount = sanitizeMoney(input.amount);
    if (amount <= 0) {
      throw new Error('Nominal kasbon harus lebih dari Rp 0.');
    }
    const nowIso = new Date().toISOString();
    const created: Kasbon = {
      id: generateId('ksb'),
      date: input.date || nowIso,
      capsterId: capster.id,
      capsterNameSnapshot: capster.name,
      amount,
      notes: input.notes?.trim() || undefined,
      settlementId: null,
      createdByUserId: input.createdByUserId,
      createdAt: nowIso,
    };
    db.kasbons.unshift(created);
    this.writeDatabase(db);
    return created;
  }

  async deleteKasbon(id: string): Promise<void> {
    const db = this.readDatabase();
    const target = db.kasbons.find((k) => k.id === id);
    if (!target) return;
    if (target.settlementId !== null) {
      throw new Error('Kasbon yang sudah dipotong pada Tutup Buku tidak dapat dihapus.');
    }
    db.kasbons = db.kasbons.filter((k) => k.id !== id);
    this.writeDatabase(db);
  }

  async getSettlementPreviews(): Promise<CapsterSettlementPreview[]> {
    const db = this.readDatabase();
    const capsters = db.users.filter((u) => u.role === 'capster');

    return capsters
      .map((capster) => {
        const unsettledTrx = db.transactions.filter(
          (t) => t.capsterId === capster.id && t.settlementId === null
        );
        const unsettledKasbons = db.kasbons.filter(
          (k) => k.capsterId === capster.id && k.settlementId === null
        );

        const totalServicePrice = unsettledTrx.reduce(
          (sum, t) => sum + t.servicePrice,
          0
        );
        const totalCommission = unsettledTrx.reduce(
          (sum, t) => sum + t.commissionAmount,
          0
        );
        const totalCallFee = unsettledTrx.reduce((sum, t) => sum + t.callFee, 0);
        const totalTips = unsettledTrx.reduce((sum, t) => sum + t.tips, 0);
        const totalCapsterRights = totalCommission + totalCallFee + totalTips;

        const totalCashInHand = unsettledTrx
          .filter((t) => t.paymentMethod === 'cash')
          .reduce((sum, t) => sum + t.grossTotal, 0);

        const totalNonCashGross = unsettledTrx
          .filter((t) => t.paymentMethod !== 'cash')
          .reduce((sum, t) => sum + t.grossTotal, 0);

        const totalKasbon = unsettledKasbons.reduce((sum, k) => sum + k.amount, 0);
        const netBalance = totalCapsterRights - totalCashInHand - totalKasbon;

        return {
          capster,
          transactions: unsettledTrx,
          kasbons: unsettledKasbons,
          transactionCount: unsettledTrx.length,
          totalServicePrice,
          totalCommission,
          totalCallFee,
          totalTips,
          totalCapsterRights,
          totalCashInHand,
          totalNonCashGross,
          totalKasbon,
          netBalance,
          direction: computeDirection(netBalance),
        };
      })
      .filter(
        (p) =>
          p.capster.isActive ||
          p.transactionCount > 0 ||
          p.totalKasbon > 0
      );
  }

  async getSettlements(capsterId?: string): Promise<SettlementRecord[]> {
    const db = this.readDatabase();
    return db.settlements
      .filter((s) => !capsterId || s.capsterId === capsterId)
      .sort(
        (a, b) =>
          new Date(b.settledAt).getTime() - new Date(a.settledAt).getTime()
      );
  }

  async createSettlement(input: CreateSettlementInput): Promise<SettlementRecord> {
    const db = this.readDatabase();
    const capster = db.users.find(
      (u) => u.id === input.capsterId && u.role === 'capster'
    );
    if (!capster) {
      throw new Error('Capster tidak ditemukan.');
    }

    const unsettledTrx = db.transactions.filter(
      (t) => t.capsterId === capster.id && t.settlementId === null
    );
    const unsettledKasbons = db.kasbons.filter(
      (k) => k.capsterId === capster.id && k.settlementId === null
    );

    if (unsettledTrx.length === 0 && unsettledKasbons.length === 0) {
      throw new Error(
        `Tidak ada transaksi atau kasbon aktif yang belum ditutup buku untuk ${capster.name}.`
      );
    }

    const totalServicePrice = unsettledTrx.reduce(
      (sum, t) => sum + t.servicePrice,
      0
    );
    const totalCommission = unsettledTrx.reduce(
      (sum, t) => sum + t.commissionAmount,
      0
    );
    const totalCallFee = unsettledTrx.reduce((sum, t) => sum + t.callFee, 0);
    const totalTips = unsettledTrx.reduce((sum, t) => sum + t.tips, 0);
    const totalCapsterRights = totalCommission + totalCallFee + totalTips;
    const totalCashInHand = unsettledTrx
      .filter((t) => t.paymentMethod === 'cash')
      .reduce((sum, t) => sum + t.grossTotal, 0);
    const totalKasbon = unsettledKasbons.reduce((sum, k) => sum + k.amount, 0);
    const netBalance = totalCapsterRights - totalCashInHand - totalKasbon;

    const allDates = [
      ...unsettledTrx.map((t) => new Date(t.date).getTime()),
      ...unsettledKasbons.map((k) => new Date(k.date).getTime()),
    ].filter((ms) => !Number.isNaN(ms));

    const settlementId = generateId('stl');
    const trxIds = unsettledTrx.map((t) => t.id);
    const kasbonIds = unsettledKasbons.map((k) => k.id);

    const record: SettlementRecord = {
      id: settlementId,
      settledAt: new Date().toISOString(),
      periodStart:
        allDates.length > 0
          ? new Date(Math.min(...allDates)).toISOString()
          : undefined,
      periodEnd:
        allDates.length > 0
          ? new Date(Math.max(...allDates)).toISOString()
          : undefined,
      capsterId: capster.id,
      capsterNameSnapshot: capster.name,
      transactionCount: unsettledTrx.length,
      totalServicePrice,
      totalCommission,
      totalCallFee,
      totalTips,
      totalCapsterRights,
      totalCashInHand,
      totalKasbon,
      netBalance,
      direction: computeDirection(netBalance),
      transactionIds: trxIds,
      kasbonIds,
      notes: input.notes?.trim() || undefined,
      settledByUserId: input.settledByUserId,
    };

    db.transactions = db.transactions.map((t) =>
      trxIds.includes(t.id) ? { ...t, settlementId } : t
    );
    db.kasbons = db.kasbons.map((k) =>
      kasbonIds.includes(k.id) ? { ...k, settlementId } : k
    );
    db.settlements.unshift(record);
    this.writeDatabase(db);
    return record;
  }

  async exportDatabase(): Promise<BarbershopDatabase> {
    const db = this.readDatabase();
    return {
      ...db,
      exportedAt: new Date().toISOString(),
    };
  }

  async importDatabase(payload: unknown): Promise<BarbershopDatabase> {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Format file JSON tidak valid.');
    }
    const candidate = payload as Partial<BarbershopDatabase>;
    if (
      !Array.isArray(candidate.users) ||
      !Array.isArray(candidate.services) ||
      !Array.isArray(candidate.transactions)
    ) {
      throw new Error(
        'File backup tidak lengkap: wajib memiliki data users, services, dan transactions.'
      );
    }

    const hasOwner = candidate.users.some((u) => u.role === 'owner' && u.isActive);
    if (!hasOwner) {
      throw new Error('File backup tidak memiliki akun Owner yang aktif.');
    }

    const normalized: BarbershopDatabase = {
      version:
        typeof candidate.version === 'number'
          ? candidate.version
          : CURRENT_DB_VERSION,
      users: candidate.users,
      services: candidate.services,
      transactions: candidate.transactions,
      expenses: Array.isArray(candidate.expenses) ? candidate.expenses : [],
      kasbons: Array.isArray(candidate.kasbons) ? candidate.kasbons : [],
      settlements: Array.isArray(candidate.settlements) ? candidate.settlements : [],
      allocationConfig: candidate.allocationConfig ?? {
        ...DEFAULT_ALLOCATION_CONFIG,
      },
      recurringTemplates: Array.isArray(candidate.recurringTemplates)
        ? candidate.recurringTemplates
        : createDefaultRecurringTemplates(),
    };

    this.writeDatabase(normalized);
    return normalized;
  }

  async resetToDemoData(): Promise<BarbershopDatabase> {
    const seed = createSeedDatabase();
    this.writeDatabase(seed);
    return seed;
  }

  async getThemePreference(): Promise<ThemeMode> {
    if (!this.isBrowser()) return this.themeFallback;
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch {
      // ignore
    }
    return 'dark';
  }

  async setThemePreference(theme: ThemeMode): Promise<void> {
    this.themeFallback = theme;
    if (!this.isBrowser()) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }

  async getAllocationConfig(): Promise<IncomeAllocationConfig> {
    const db = this.readDatabase();
    return db.allocationConfig ?? { ...DEFAULT_ALLOCATION_CONFIG };
  }

  async saveAllocationConfig(
    config: IncomeAllocationConfig
  ): Promise<IncomeAllocationConfig> {
    const sanitized: IncomeAllocationConfig = {
      sewaPercent: clampPercent(config.sewaPercent),
      gajiBonusPercent: clampPercent(config.gajiBonusPercent),
      listrikOperasionalPercent: clampPercent(config.listrikOperasionalPercent),
      inventarisPerlengkapanPercent: clampPercent(
        config.inventarisPerlengkapanPercent
      ),
    };
    const total =
      sanitized.sewaPercent +
      sanitized.gajiBonusPercent +
      sanitized.listrikOperasionalPercent +
      sanitized.inventarisPerlengkapanPercent;
    if (total > 100) {
      throw new Error(
        `Total persentase alokasi (${total}%) tidak boleh melebihi 100%.`
      );
    }
    const db = this.readDatabase();
    db.allocationConfig = sanitized;
    this.writeDatabase(db);
    return sanitized;
  }

  async getRecurringTemplates(): Promise<RecurringExpenseTemplate[]> {
    const db = this.readDatabase();
    return db.recurringTemplates ?? [];
  }

  async createRecurringTemplate(input: {
    category: ExpenseCategory;
    description: string;
    amount: number;
  }): Promise<RecurringExpenseTemplate> {
    const db = this.readDatabase();
    if (!input.description.trim()) {
      throw new Error('Nama template biaya wajib diisi.');
    }
    const amount = sanitizeMoney(input.amount);
    if (amount <= 0) {
      throw new Error('Nominal biaya rutin harus lebih dari Rp 0.');
    }
    const created: RecurringExpenseTemplate = {
      id: generateId('tpl'),
      category: input.category,
      description: input.description.trim(),
      amount,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    const list = db.recurringTemplates ?? [];
    list.push(created);
    db.recurringTemplates = list;
    this.writeDatabase(db);
    return created;
  }

  async updateRecurringTemplate(
    id: string,
    patch: {
      category?: ExpenseCategory;
      description?: string;
      amount?: number;
      isActive?: boolean;
    }
  ): Promise<RecurringExpenseTemplate> {
    const db = this.readDatabase();
    const list = db.recurringTemplates ?? [];
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) {
      throw new Error('Template biaya tidak ditemukan.');
    }
    const current = list[idx];
    const nextAmount =
      patch.amount !== undefined ? sanitizeMoney(patch.amount) : current.amount;
    if (nextAmount <= 0) {
      throw new Error('Nominal biaya rutin harus lebih dari Rp 0.');
    }
    const nextDesc =
      patch.description !== undefined
        ? patch.description.trim()
        : current.description;
    if (!nextDesc) {
      throw new Error('Nama template biaya wajib diisi.');
    }
    const updated: RecurringExpenseTemplate = {
      ...current,
      category: patch.category ?? current.category,
      description: nextDesc,
      amount: nextAmount,
      isActive: patch.isActive ?? current.isActive,
    };
    list[idx] = updated;
    db.recurringTemplates = list;
    this.writeDatabase(db);
    return updated;
  }

  async deleteRecurringTemplate(id: string): Promise<void> {
    const db = this.readDatabase();
    db.recurringTemplates = (db.recurringTemplates ?? []).filter(
      (t) => t.id !== id
    );
    this.writeDatabase(db);
  }

  async applyRecurringTemplates(
    templateIds: string[],
    dateIso: string,
    createdByUserId: string
  ): Promise<Expense[]> {
    const db = this.readDatabase();
    const list = db.recurringTemplates ?? [];
    const selected = list.filter((t) => templateIds.includes(t.id));
    if (selected.length === 0) {
      throw new Error('Pilih minimal satu template biaya untuk dicatat.');
    }
    const nowIso = new Date().toISOString();
    const createdExpenses: Expense[] = selected.map((tpl) => ({
      id: generateId('exp'),
      date: dateIso || nowIso,
      category: tpl.category,
      description: tpl.description,
      amount: sanitizeMoney(tpl.amount),
      createdByUserId,
      createdAt: nowIso,
    }));
    db.expenses.unshift(...createdExpenses);
    this.writeDatabase(db);
    return createdExpenses;
  }
}

export const repository: IBarbershopRepository = new LocalStorageBarbershopRepository();
export { THEME_STORAGE_KEY };
