export type AppIconName =
  | 'home'
  | 'calendar'
  | 'plus'
  | 'budgets'
  | 'more'
  | 'eye'
  | 'eyeOff'
  | 'bank'
  | 'wallet'
  | 'card'
  | 'cash'
  | 'category'
  | 'handshake'
  | 'repeat'
  | 'export'
  | 'share'
  | 'food'
  | 'coffee'
  | 'car'
  | 'fuel'
  | 'shopping'
  | 'groceries'
  | 'homeBill'
  | 'utility'
  | 'wifi'
  | 'health'
  | 'fitness'
  | 'travel'
  | 'entertainment'
  | 'education'
  | 'salary'
  | 'trendingUp'
  | 'trendingDown'
  | 'incomeArrow'
  | 'expenseArrow'
  | 'transfer'
  | 'chevronRight'
  | 'chevronLeft'
  | 'back'
  | 'close'
  | 'check'
  | 'checkCircle'
  | 'trash'
  | 'edit'
  | 'search'
  | 'filter'
  | 'sparkle'
  | 'star'
  | 'goal'
  | 'savings'
  | 'receipt'
  | 'tune'
  | 'backspace'
  | 'schedule'
  | 'warning'
  | 'shield'
  | 'info'
  | 'camera'
  | 'image'
  | 'split'
  | 'calculator'
  | 'undo'
  | 'dateRange';

/**
 * Strict accounting transaction types:
 * - income: Adds to account balance & monthly income.
 * - expense: Subtracts from account balance & counts toward monthly expenses & budgets.
 * - transfer: Self-transfer between accounts (Bank -> Cash, Bank -> Credit Card bill). Net cash flow = 0.
 * - investment: Moves money from Bank/source account to an Investment asset. Never counts as expense.
 * - refund: Reduces the original expense category (negative expense) & adds back to account. Never inflates income.
 */
export type TransactionType = 'income' | 'expense' | 'transfer' | 'investment' | 'refund';

export type SpendIntent = 'need' | 'want';

export type AccountType = 'cash' | 'bank' | 'credit' | 'wallet' | 'investment';

export type CategoryKind = 'expense' | 'income' | 'investment';

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  /**
   * Signed balance:
   * - Positive for cash/bank/wallet/investment assets.
   * - Negative for credit card amount owed (e.g., -18450 means ₹18,450 billed/outstanding).
   */
  balance: number;
  includeInTotalBalance: boolean;
  lastFour?: string;
  /** Credit-card-specific metadata */
  creditLimit?: number;
  billingDate?: number; // Day of month (1-31)
  dueDate?: number;     // Day of month (1-31)
  icon: AppIconName;
  accentColor: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryKind;
  /** Undefined for top-level parent categories; points to parent Category.id for sub-categories. */
  parentId?: string;
  icon: AppIconName;
  color: string;
  tint: string;
  isCustom?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Always stored as a positive number; accounting sign is determined strictly by `type`. */
  amount: number;
  /** Selected category (may be a parent OR a sub-category). */
  categoryId?: string;
  /** Optional explicit parent category id when `categoryId` is a sub-category (auto-resolved if omitted). */
  parentCategoryId?: string;
  /** Primary account (source for expense/transfer/investment; destination for income/refund). */
  accountId: string;
  /** Destination account for `transfer` and `investment` moves. */
  toAccountId?: string;
  /** Separate Need vs Want classification for expense/refund tracking (never a category). */
  spendIntent?: SpendIntent;
  /** Normalized custom tags without leading `#`, e.g. ['GoaTrip', 'Reimbursable']. */
  tags: string[];
  /** Optional reference to an original expense transaction (for refunds). */
  linkedTransactionId?: string;
  /** Shared group id when a single bill is split across 2+ categories. */
  splitGroupId?: string;
  /** Optional local URI for an attached receipt image (via expo-image-picker). */
  receiptUri?: string;
  title: string;
  note?: string;
  date: string;      // YYYY-MM-DD
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Budget {
  id: string;
  /** Typically a parent expense category id; sub-category spends & refunds roll up automatically. */
  categoryId: string;
  limit: number;
}

export type SavingsGoalKind = 'monthly' | 'cumulative';

export interface SavingsGoal {
  id: string;
  name: string;
  /** 'monthly' auto-links to current cycle's Total Savings and resets each monthStartDay. */
  kind: SavingsGoalKind;
  target: number;
  /** Used for 'cumulative' goals; for 'monthly' goals, effective saved is derived from cycle savings. */
  saved: number;
  /** Optional recurring monthly contribution used to auto-calculate estimated completion date. */
  monthlyContribution?: number;
  /** Optional explicit target completion date (YYYY-MM-DD). */
  targetDate?: string;
  icon: AppIconName;
  note?: string;
}

export type UdhaarDirection = 'lent' | 'borrowed';

export interface UdhaarRepayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface UdhaarEntry {
  id: string;
  person: string;
  amount: number;
  direction: UdhaarDirection; // 'lent' = they owe me, 'borrowed' = I owe them
  dueDate?: string; // YYYY-MM-DD
  note?: string;
  /** Partial repayment history. Settled automatically when sum(repayments) >= amount. */
  repayments: UdhaarRepayment[];
  settled: boolean;
  createdAt: string;
}

export type RecurringFrequency = 'monthly' | 'weekly' | 'yearly';
export type RecurringCategoryTag = 'bill' | 'emi' | 'subscription' | 'sip' | 'income';

export interface RecurringItem {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income' | 'investment';
  kind: RecurringCategoryTag;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  spendIntent?: SpendIntent;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  active: boolean;
  autoPay: boolean;
}

export interface CurrencyConfig {
  code: 'INR' | 'USD' | 'EUR' | 'GBP';
  symbol: string;
  locale: string;
}

export interface MoneyState {
  schemaVersion: number;
  updatedAt: string;
  hideAmounts: boolean;
  currency: CurrencyConfig;
  accounts: Account[];
  categories: Category[];
  /** User's saved custom tags for quick reuse across entries. */
  savedTags: string[];
  /** Custom Month Start Date (1..28, e.g., 1st or salary day like 5th). */
  monthStartDay: number;
  /** Overall monthly budget limit (tracked separately from sum of category budgets). */
  overallMonthlyBudget: number;
  /**
   * Maps `"${cycleKey}:${categoryId}"` -> highest acknowledged threshold alert level
   * so each threshold alert fires once per category/month cycle.
   */
  acknowledgedBudgetAlerts: Record<string, 'info_50' | 'caution_80' | 'limit_100' | 'exceeded'>;
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  udhaar: UdhaarEntry[];
  recurring: RecurringItem[];
}

export interface AccountingPeriodMetrics {
  /** Sum of `income` transactions only. Refunds never inflate income. */
  income: number;
  /** Gross sum of `expense` transactions before refunds. */
  grossExpense: number;
  /** Sum of `refund` transactions (which offset expenses). */
  refunds: number;
  /** Net expense = grossExpense - refunds (can be negative if refund exceeds period spend). */
  netExpense: number;
  /** Sum of `investment` transactions (never counted as expense). */
  investments: number;
  /** Sum of `transfer` transactions (informational; net cash flow = 0). */
  transfers: number;
  /** Operating cash flow = income - netExpense (excludes self-transfers; tracks investments separately). */
  netCashFlow: number;
  /** Net spend split by Need vs Want (after refunds tagged need/want). */
  needExpense: number;
  wantExpense: number;
  /**
   * Net spend per category ID (both sub-category IDs and rolled-up parent category IDs).
   * Refunds subtract from their category & parent category.
   */
  spentByCategory: Record<string, number>;
}

export interface UndoToastState {
  id: string;
  message: string;
  undoLabel?: string;
  /** IDs to remove when undoing newly added transaction(s), or full snapshots to restore on delete undo. */
  undoKind: 'removeAdded' | 'restoreDeleted';
  transactionIds?: string[];
  deletedSnapshots?: Transaction[];
}
