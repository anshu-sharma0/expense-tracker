import type {
  Account,
  AccountingPeriodMetrics,
  Category,
  Transaction,
  TransactionType,
} from '@/types/finance';

export const TRANSACTION_TYPE_META: Record<
  TransactionType,
  { label: string; shortLabel: string; ruleHint: string }
> = {
  expense: {
    label: 'Expense',
    shortLabel: 'Expense',
    ruleHint: 'Subtracts from account & counts toward monthly budgets',
  },
  income: {
    label: 'Income',
    shortLabel: 'Income',
    ruleHint: 'Adds to account balance & monthly income',
  },
  transfer: {
    label: 'Self-Transfer',
    shortLabel: 'Transfer',
    ruleHint: 'Moves between accounts · Net flow 0 · Never an expense',
  },
  investment: {
    label: 'Investment',
    shortLabel: 'Invest',
    ruleHint: 'Moves to investment asset · Does not count as expense',
  },
  refund: {
    label: 'Refund',
    shortLabel: 'Refund',
    ruleHint: 'Reduces expense category · Never inflates income',
  },
};

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '');
}

export function normalizeTags(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of rawTags) {
    const clean = normalizeTag(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function resolveCategoryHierarchy(
  categoryId: string | undefined,
  categories: Category[]
): { category?: Category; parent?: Category; parentCategoryId?: string } {
  if (!categoryId) return {};
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return {};
  if (!category.parentId) {
    return { category, parent: undefined, parentCategoryId: undefined };
  }
  const parent = categories.find((c) => c.id === category.parentId);
  return { category, parent, parentCategoryId: parent?.id ?? category.parentId };
}

/**
 * Pure accounting balance transition for every strict transaction type.
 * Pass `multiplier = 1` when recording a transaction, `-1` when reversing/deleting it.
 */
export function applyTransactionToAccounts(
  accounts: Account[],
  tx: Pick<Transaction, 'type' | 'amount' | 'accountId' | 'toAccountId'>,
  multiplier: 1 | -1,
  timestamp: string = new Date().toISOString()
): Account[] {
  const delta = tx.amount * multiplier;

  return accounts.map((acc) => {
    switch (tx.type) {
      case 'income':
      case 'refund':
        if (acc.id === tx.accountId) {
          return { ...acc, balance: acc.balance + delta, updatedAt: timestamp };
        }
        return acc;

      case 'expense':
        if (acc.id === tx.accountId) {
          return { ...acc, balance: acc.balance - delta, updatedAt: timestamp };
        }
        return acc;

      case 'transfer':
      case 'investment':
        if (acc.id === tx.accountId && acc.id === tx.toAccountId) {
          return acc;
        }
        if (acc.id === tx.accountId) {
          return { ...acc, balance: acc.balance - delta, updatedAt: timestamp };
        }
        if (tx.toAccountId && acc.id === tx.toAccountId) {
          return { ...acc, balance: acc.balance + delta, updatedAt: timestamp };
        }
        return acc;

      default:
        return acc;
    }
  });
}

/**
 * Computes total net balance strictly across accounts where `includeInTotalBalance` is true.
 */
export function computeTotalNetWorth(accounts: Account[]): number {
  return accounts.reduce((sum, acc) => (acc.includeInTotalBalance ? sum + acc.balance : sum), 0);
}

/**
 * Computes credit card utilization metrics safely.
 */
export function computeCreditUtilization(account: Account): {
  used: number;
  limit: number;
  available: number;
  ratio: number;
} | null {
  if (account.type !== 'credit' || !account.creditLimit || account.creditLimit <= 0) {
    return null;
  }
  const used = Math.max(0, account.balance < 0 ? Math.abs(account.balance) : 0);
  const available = Math.max(0, account.creditLimit - used);
  return {
    used,
    limit: account.creditLimit,
    available,
    ratio: used / account.creditLimit,
  };
}

/**
 * Strict 4-Type + Refund period summary engine.
 * - `income`: Only `income` transactions. Refunds never inflate income.
 * - `netExpense`: `expense` minus `refund`. Never includes `transfer` or `investment`.
 * - `transfers`: Net cash flow = 0 (tracked only as informational volume).
 * - `investments`: Tracked separately, never counts as expense.
 * - `spentByCategory`: Net spend (expense - refund) for BOTH sub-categories AND rolled-up parent categories.
 */
export function computePeriodMetrics(
  transactions: Transaction[],
  categories: Category[]
): AccountingPeriodMetrics {
  const catMap = new Map(categories.map((c) => [c.id, c]));

  let income = 0;
  let grossExpense = 0;
  let refunds = 0;
  let investments = 0;
  let transfers = 0;
  let needExpense = 0;
  let wantExpense = 0;
  const spentByCategory: Record<string, number> = {};

  const addCategorySpend = (tx: Transaction, signedAmount: number) => {
    if (!tx.categoryId) return;
    spentByCategory[tx.categoryId] = (spentByCategory[tx.categoryId] ?? 0) + signedAmount;
    const resolvedParentId = tx.parentCategoryId ?? catMap.get(tx.categoryId)?.parentId;
    if (resolvedParentId && resolvedParentId !== tx.categoryId) {
      spentByCategory[resolvedParentId] = (spentByCategory[resolvedParentId] ?? 0) + signedAmount;
    }
  };

  for (const tx of transactions) {
    switch (tx.type) {
      case 'income':
        income += tx.amount;
        break;

      case 'expense':
        grossExpense += tx.amount;
        if (tx.spendIntent === 'want') wantExpense += tx.amount;
        else needExpense += tx.amount;
        addCategorySpend(tx, tx.amount);
        break;

      case 'refund':
        refunds += tx.amount;
        if (tx.spendIntent === 'want') wantExpense -= tx.amount;
        else needExpense -= tx.amount;
        addCategorySpend(tx, -tx.amount);
        break;

      case 'investment':
        investments += tx.amount;
        break;

      case 'transfer':
        transfers += tx.amount;
        break;
    }
  }

  const netExpense = grossExpense - refunds;
  return {
    income,
    grossExpense,
    refunds,
    netExpense,
    investments,
    transfers,
    netCashFlow: income - netExpense,
    needExpense: Math.max(0, needExpense),
    wantExpense: Math.max(0, wantExpense),
    spentByCategory,
  };
}

/**
 * Signed cash-flow delta for a single day/row display:
 * - income: +amount
 * - expense: -amount
 * - refund: +amount (negative expense offsets daily spend)
 * - transfer: 0 (net cash flow = 0)
 * - investment: 0 (moved into an asset, not a consumption expense)
 */
export function getCashFlowDelta(tx: Pick<Transaction, 'type' | 'amount'>): number {
  switch (tx.type) {
    case 'income':
    case 'refund':
      return tx.amount;
    case 'expense':
      return -tx.amount;
    case 'transfer':
    case 'investment':
      return 0;
  }
}
