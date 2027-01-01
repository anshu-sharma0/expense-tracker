import type { Budget, Category, Transaction } from '@/types/finance';

export interface MonthComparison {
  dayOfMonth: number;
  rangeLabel: string;       // e.g. "1st–15th" or "1st"
  currentSpent: number;     // Net expense (expense - refund) for 1..day of current month
  previousSpent: number;    // Net expense (expense - refund) for 1..clampedDay of previous month
  delta: number;            // currentSpent - previousSpent (negative = less spent!)
  percentChange: number | null; // null when previousSpent <= 0
  trend: 'less' | 'more' | 'same' | 'no_baseline';
}

export interface BudgetSnapshot {
  totalLimit: number;
  totalSpent: number;
  remaining: number;
  ratio: number;
  daysLeft: number;         // Inclusive of today (at least 1)
  safeDailySpend: number;   // max(0, remaining) / daysLeft
}

export interface CategorySlice {
  id: string;
  name: string;
  amount: number;
  sharePct: number;         // 0..100
  color: string;
  tint: string;
  isOthers?: boolean;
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
 * Respects strict accounting: net of refunds, excludes transfers & investments.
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

/**
 * Calculates overall monthly budget progress & Safe Daily Spend (Remaining ÷ Days left).
 */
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

const OTHERS_COLOR = '#B8B2A6';
const OTHERS_TINT = '#F2F0EC';

/**
 * Aggregates current-month net spend across TOP-LEVEL parent categories
 * into top 5 categories + "Others" with Spend Share %.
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
    amount,
    sharePct: Math.round((amount / total) * 100),
    color: cat.color,
    tint: cat.tint,
  }));

  if (othersAmount > 0) {
    slices.push({
      id: 'cat_others',
      name: 'Others',
      amount: othersAmount,
      sharePct: Math.max(1, Math.round((othersAmount / total) * 100)),
      color: OTHERS_COLOR,
      tint: OTHERS_TINT,
      isOthers: true,
    });
  }

  return { total, slices };
}
