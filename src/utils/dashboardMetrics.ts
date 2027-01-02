import { Colors } from '@/theme/tokens';
import type { Account, AppIconName, Budget, Category, Transaction } from '@/types/finance';
import { getMonthKey } from '@/utils/format';

export interface MonthComparison {
  dayOfMonth: number;
  rangeLabel: string;
  currentSpent: number;
  previousSpent: number;
  delta: number;
  percentChange: number | null;
  trend: 'less' | 'more' | 'same' | 'no_baseline';
}

export interface BudgetSnapshot {
  totalLimit: number;
  totalSpent: number;
  remaining: number;
  ratio: number;
  daysLeft: number;
  safeDailySpend: number;
}

export interface CategorySlice {
  id: string;
  name: string;
  icon?: AppIconName;
  amount: number;
  sharePct: number; // 0..100
  txCount: number;
  color: string;
  tint: string;
  isOthers?: boolean;
}

export type BreakdownMode = 'expense' | 'income' | 'need_want';

export interface CategoryBreakdownResult {
  total: number;
  totalTxCount: number;
  slices: CategorySlice[];
}

export interface PeriodSummaryStats {
  income: number;
  grossExpense: number;
  refunds: number;
  netExpense: number;
  investments: number;
  transfers: number;
  netSavings: number;
  savingsRate: number;
  needExpense: number;
  wantExpense: number;
  needPct: number;
  wantPct: number;
  txCount: number;
  expenseTxCount: number;
  avgExpense: number;
  avgDailySpend: number;
  highestDay?: { date: string; amount: number };
  topCategory?: CategorySlice;
}

export interface MonthlyCashflowPoint {
  key: string;
  label: string;
  income: number;
  netExpense: number;
  isCurrent: boolean;
}

export interface AccountStatRow {
  account: Account;
  income: number;
  netExpense: number;
  txCount: number;
}

function getOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function netExpenseForDateRange(
  transactions: Transaction[],
  year: number,
  monthIndex: number,
  endDayInclusive: number
): number {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const startKey = `${year}-${mm}-01`;
  const endKey = `${year}-${mm}-${String(endDayInclusive).padStart(2, '0')}`;

  let gross = 0;
  let refunds = 0;
  for (const tx of transactions) {
    if (tx.date < startKey || tx.date > endKey) continue;
    if (tx.type === 'expense') gross += tx.amount;
    else if (tx.type === 'refund') refunds += tx.amount;
  }
  return Math.max(0, gross - refunds);
}

/**
 * Compares exact same day-of-month range between current month and previous month.
 */
export function computeMonthToDateComparison(
  transactions: Transaction[],
  referenceDate: Date = new Date()
): MonthComparison {
  const currYear = referenceDate.getFullYear();
  const currMonth = referenceDate.getMonth();
  const day = referenceDate.getDate();

  const prevMonthDate = new Date(currYear, currMonth - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();
  const daysInPrevMonth = new Date(prevYear, prevMonth + 1, 0).getDate();
  const prevEndDay = Math.min(day, daysInPrevMonth);

  const currentSpent = netExpenseForDateRange(transactions, currYear, currMonth, day);
  const previousSpent = netExpenseForDateRange(transactions, prevYear, prevMonth, prevEndDay);
  const delta = Math.round((currentSpent - previousSpent) * 100) / 100;

  const rangeLabel = day === 1 ? '1st' : `1st–${getOrdinal(day)}`;

  if (previousSpent <= 0) {
    return {
      dayOfMonth: day,
      rangeLabel,
      currentSpent,
      previousSpent,
      delta,
      percentChange: null,
      trend: currentSpent === 0 ? 'same' : 'no_baseline',
    };
  }

  const percentChange = Math.round((Math.abs(delta) / previousSpent) * 100);
  const trend = delta < 0 ? 'less' : delta > 0 ? 'more' : 'same';

  return {
    dayOfMonth: day,
    rangeLabel,
    currentSpent,
    previousSpent,
    delta,
    percentChange,
    trend,
  };
}

export function computeBudgetSnapshot(
  budgets: Budget[],
  spentByCategory: Record<string, number>,
  referenceDate: Date = new Date()
): BudgetSnapshot {
  const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + Math.max(0, spentByCategory[b.categoryId] ?? 0), 0);
  const remaining = totalLimit - totalSpent;
  const ratio = totalLimit > 0 ? totalSpent / totalLimit : 0;

  const daysInMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - referenceDate.getDate() + 1);
  const safeDailySpend = remaining > 0 ? Math.round(remaining / daysLeft) : 0;

  return {
    totalLimit,
    totalSpent,
    remaining,
    ratio,
    daysLeft,
    safeDailySpend,
  };
}

const FALLBACK_COLORS = [
  Colors.terracotta,
  '#4B6580',
  '#3E7A61',
  Colors.goldDark,
  '#6E5A7A',
  '#9D6E48',
  '#487478',
  '#AE5B6B',
];

/**
 * Full breakdown showing EVERY non-zero category (with amount, %, and txCount)
 * for Expense (net of refunds), Income, or Need vs Want mode.
 */
export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  mode: BreakdownMode
): CategoryBreakdownResult {
  if (mode === 'need_want') {
    let needAmt = 0;
    let wantAmt = 0;
    let needCount = 0;
    let wantCount = 0;

    for (const tx of transactions) {
      if (tx.type !== 'expense' && tx.type !== 'refund') continue;
      const sign = tx.type === 'refund' ? -1 : 1;
      if (tx.spendIntent === 'want') {
        wantAmt += sign * tx.amount;
        if (tx.type === 'expense') wantCount += 1;
      } else {
        needAmt += sign * tx.amount;
        if (tx.type === 'expense') needCount += 1;
      }
    }

    const safeNeed = Math.max(0, Math.round(needAmt * 100) / 100);
    const safeWant = Math.max(0, Math.round(wantAmt * 100) / 100);
    const total = safeNeed + safeWant;
    if (total <= 0) return { total: 0, totalTxCount: 0, slices: [] };

    const slices: CategorySlice[] = [];
    if (safeNeed > 0) {
      slices.push({
        id: 'intent_need',
        name: 'Need',
        icon: 'shield',
        amount: safeNeed,
        sharePct: Math.round((safeNeed / total) * 100),
        txCount: needCount,
        color: Colors.emerald,
        tint: Colors.emeraldLight,
      });
    }
    if (safeWant > 0) {
      slices.push({
        id: 'intent_want',
        name: 'Want',
        icon: 'sparkle',
        amount: safeWant,
        sharePct: Math.round((safeWant / total) * 100),
        txCount: wantCount,
        color: Colors.goldDark,
        tint: Colors.goldLight,
      });
    }
    slices.sort((a, b) => b.amount - a.amount);
    return { total, totalTxCount: needCount + wantCount, slices };
  }

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { amount: number; txCount: number }>();

  for (const tx of transactions) {
    if (mode === 'expense') {
      if (tx.type !== 'expense' && tx.type !== 'refund') continue;
    } else if (tx.type !== 'income') {
      continue;
    }

    const rawCat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
    const parentId = tx.parentCategoryId ?? rawCat?.parentId ?? tx.categoryId ?? 'uncategorized';
    const current = totals.get(parentId) ?? { amount: 0, txCount: 0 };
    const sign = mode === 'expense' && tx.type === 'refund' ? -1 : 1;
    current.amount += sign * tx.amount;
    if (mode === 'income' || tx.type === 'expense') {
      current.txCount += 1;
    }
    totals.set(parentId, current);
  }

  const rawSlices = Array.from(totals.entries())
    .map(([id, entry], idx) => {
      const cat = catMap.get(id);
      const amount = Math.max(0, Math.round(entry.amount * 100) / 100);
      return {
        id,
        name: cat?.name ?? 'Other',
        icon: cat?.icon ?? 'other',
        amount,
        txCount: entry.txCount,
        color: cat?.color ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        tint: cat?.tint ?? Colors.surfaceMuted,
      };
    })
    .filter((s) => s.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = rawSlices.reduce((sum, s) => sum + s.amount, 0);
  const totalTxCount = rawSlices.reduce((sum, s) => sum + s.txCount, 0);

  if (total <= 0) {
    return { total: 0, totalTxCount: 0, slices: [] };
  }

  const slices: CategorySlice[] = rawSlices.map((s) => ({
    ...s,
    sharePct: Math.max(1, Math.round((s.amount / total) * 100)),
  }));

  return { total, totalTxCount, slices };
}

export function computePeriodSummaryStats(
  transactions: Transaction[],
  categories: Category[],
  daySpan: number
): PeriodSummaryStats {
  let income = 0;
  let grossExpense = 0;
  let refunds = 0;
  let investments = 0;
  let transfers = 0;
  let needExpense = 0;
  let wantExpense = 0;
  let expenseTxCount = 0;
  const daySpendMap = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      grossExpense += tx.amount;
      expenseTxCount += 1;
      if (tx.spendIntent === 'want') wantExpense += tx.amount;
      else needExpense += tx.amount;
      daySpendMap.set(tx.date, (daySpendMap.get(tx.date) ?? 0) + tx.amount);
    } else if (tx.type === 'refund') {
      refunds += tx.amount;
      if (tx.spendIntent === 'want') wantExpense -= tx.amount;
      else needExpense -= tx.amount;
      daySpendMap.set(tx.date, (daySpendMap.get(tx.date) ?? 0) - tx.amount);
    } else if (tx.type === 'investment') {
      investments += tx.amount;
    } else if (tx.type === 'transfer') {
      transfers += tx.amount;
    }
  }

  const netExpense = Math.max(0, grossExpense - refunds);
  const safeNeed = Math.max(0, needExpense);
  const safeWant = Math.max(0, wantExpense);
  const intentTotal = safeNeed + safeWant;
  const netSavings = income - netExpense;
  const savingsRate = income > 0 ? Math.round((netSavings / income) * 1000) / 10 : 0;

  let highestDay: { date: string; amount: number } | undefined;
  for (const [date, amt] of daySpendMap.entries()) {
    if (amt <= 0) continue;
    if (!highestDay || amt > highestDay.amount) {
      highestDay = { date, amount: amt };
    }
  }

  const expBreakdown = computeCategoryBreakdown(transactions, categories, 'expense');
  const safeDays = Math.max(1, daySpan);

  return {
    income,
    grossExpense,
    refunds,
    netExpense,
    investments,
    transfers,
    netSavings,
    savingsRate,
    needExpense: safeNeed,
    wantExpense: safeWant,
    needPct: intentTotal > 0 ? Math.round((safeNeed / intentTotal) * 100) : 0,
    wantPct: intentTotal > 0 ? Math.round((safeWant / intentTotal) * 100) : 0,
    txCount: transactions.length,
    expenseTxCount,
    avgExpense: expenseTxCount > 0 ? Math.round(grossExpense / expenseTxCount) : 0,
    avgDailySpend: Math.round(netExpense / safeDays),
    highestDay,
    topCategory: expBreakdown.slices[0],
  };
}

export function computeMonthlyCashflowSeries(
  transactions: Transaction[],
  monthsCount: number = 6,
  referenceDate: Date = new Date()
): MonthlyCashflowPoint[] {
  const points: MonthlyCashflowPoint[] = [];
  const map = new Map<string, MonthlyCashflowPoint>();

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const key = getMonthKey(d);
    const pt: MonthlyCashflowPoint = {
      key,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      income: 0,
      netExpense: 0,
      isCurrent: i === 0,
    };
    points.push(pt);
    map.set(key, pt);
  }

  for (const tx of transactions) {
    const pt = map.get(getMonthKey(tx.date));
    if (!pt) continue;
    if (tx.type === 'income') pt.income += tx.amount;
    else if (tx.type === 'expense') pt.netExpense += tx.amount;
    else if (tx.type === 'refund') pt.netExpense -= tx.amount;
  }

  return points.map((p) => ({ ...p, netExpense: Math.max(0, p.netExpense) }));
}

export function computeAccountBreakdown(
  transactions: Transaction[],
  accounts: Account[]
): AccountStatRow[] {
  const stats = new Map<string, { income: number; netExpense: number; txCount: number }>();
  for (const tx of transactions) {
    const row = stats.get(tx.accountId) ?? { income: 0, netExpense: 0, txCount: 0 };
    row.txCount += 1;
    if (tx.type === 'income') row.income += tx.amount;
    else if (tx.type === 'expense') row.netExpense += tx.amount;
    else if (tx.type === 'refund') row.netExpense -= tx.amount;
    stats.set(tx.accountId, row);
  }

  return accounts
    .map((account) => {
      const s = stats.get(account.id) ?? { income: 0, netExpense: 0, txCount: 0 };
      return {
        account,
        income: s.income,
        netExpense: Math.max(0, s.netExpense),
        txCount: s.txCount,
      };
    })
    .filter((r) => r.txCount > 0)
    .sort((a, b) => b.netExpense - a.netExpense);
}

const OTHERS_COLOR = '#B8B2A6';
const OTHERS_TINT = '#F2F0EC';

/**
 * Legacy helper kept for compatibility: Top N + Others slices from spentByCategory map.
 */
export function computeCategoryDonutSlices(
  spentByCategory: Record<string, number>,
  categories: Category[],
  topCount: number = 5
): { total: number; slices: CategorySlice[] } {
  const parentCategories = categories.filter((c) => c.type === 'expense' && !c.parentId);

  const raw = parentCategories
    .map((cat) => ({
      cat,
      amount: Math.max(0, spentByCategory[cat.id] ?? 0),
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = raw.reduce((s, r) => s + r.amount, 0);
  if (total <= 0) {
    return { total: 0, slices: [] };
  }

  const head = raw.slice(0, topCount);
  const tail = raw.slice(topCount);
  const othersAmount = tail.reduce((s, r) => s + r.amount, 0);

  const slices: CategorySlice[] = head.map(({ cat, amount }) => ({
    id: cat.id,
    name: cat.name,
    icon: cat.icon,
    amount,
    sharePct: Math.round((amount / total) * 100),
    txCount: 0,
    color: cat.color,
    tint: cat.tint,
  }));

  if (othersAmount > 0) {
    slices.push({
      id: 'cat_others',
      name: 'Others',
      icon: 'other',
      amount: othersAmount,
      sharePct: Math.max(1, Math.round((othersAmount / total) * 100)),
      txCount: 0,
      color: OTHERS_COLOR,
      tint: OTHERS_TINT,
      isOthers: true,
    });
  }

  return { total, slices };
}
