import type { Budget, SavingsGoal, Transaction } from '@/types/finance';

export type BudgetAlertLevel = 'none' | 'info_50' | 'caution_80' | 'limit_100' | 'exceeded';

export interface BudgetCycleBounds {
  monthStartDay: number;
  cycleKey: string;         // YYYY-MM-DD of cycle start
  start: string;            // YYYY-MM-DD inclusive
  end: string;              // YYYY-MM-DD inclusive
  nextReset: string;        // YYYY-MM-DD of next cycle start
  label: string;            // e.g. "1 Jan – 31 Jan" or "5 Dec – 4 Jan"
  daysInCycle: number;
  daysLeft: number;         // Inclusive of today (>= 1)
}

export interface ThresholdAlertMeta {
  level: BudgetAlertLevel;
  badgeLabel: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  barColor: string;
  rank: number;
}

const ALERT_RANK: Record<BudgetAlertLevel, number> = {
  none: 0,
  info_50: 1,
  caution_80: 2,
  limit_100: 3,
  exceeded: 4,
};

function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDayMonth(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function clampDay(year: number, monthIndex: number, day: number): number {
  const max = new Date(year, monthIndex + 1, 0).getDate();
  return Math.max(1, Math.min(day, max));
}

/**
 * Computes active budget cycle bounds for any custom Month Start Date (1..28, e.g., salary day 5).
 */
export function getBudgetCycleBounds(
  referenceDate: Date = new Date(),
  monthStartDay: number = 1
): BudgetCycleBounds {
  const safeStart = Math.max(1, Math.min(28, Math.round(monthStartDay)));
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth();
  const todayDay = referenceDate.getDate();

  let startDate: Date;
  let nextStartDate: Date;

  if (todayDay >= safeStart) {
    startDate = new Date(y, m, clampDay(y, m, safeStart));
    nextStartDate = new Date(y, m + 1, clampDay(y, m + 1, safeStart));
  } else {
    startDate = new Date(y, m - 1, clampDay(y, m - 1, safeStart));
    nextStartDate = new Date(y, m, clampDay(y, m, safeStart));
  }

  const endDate = new Date(nextStartDate);
  endDate.setDate(endDate.getDate() - 1);

  const msPerDay = 24 * 60 * 60 * 1000;
  const startMidnight = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
  const endMidnight = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
  const todayMidnight = new Date(y, m, todayDay).getTime();

  const daysInCycle = Math.max(1, Math.round((endMidnight - startMidnight) / msPerDay) + 1);
  const daysLeft = Math.max(1, Math.round((endMidnight - todayMidnight) / msPerDay) + 1);

  const start = toKey(startDate);
  const end = toKey(endDate);

  return {
    monthStartDay: safeStart,
    cycleKey: start,
    start,
    end,
    nextReset: toKey(nextStartDate),
    label: `${formatDayMonth(startDate)} – ${formatDayMonth(endDate)}`,
    daysInCycle,
    daysLeft,
  };
}

export function filterTransactionsInCycle(
  transactions: Transaction[],
  cycle: BudgetCycleBounds
): Transaction[] {
  return transactions.filter((tx) => tx.date >= cycle.start && tx.date <= cycle.end);
}

/**
 * Strict 4-tier threshold alert classifier:
 * - >= 50% and < 80%: Soft Emerald/Blue Info badge
 * - >= 80% and < 100%: Warm Amber Caution badge
 * - === 100% (within 0.01% rounding): Soft Orange Limit Reached
 * - > 100%: Terracotta Red Budget Exceeded Warning
 */
export function getBudgetThresholdMeta(exactPct: number): ThresholdAlertMeta {
  if (exactPct > 100) {
    return {
      level: 'exceeded',
      badgeLabel: 'Budget Exceeded',
      bgColor: '#F9ECEA',
      borderColor: '#E8C5BF',
      textColor: '#B84233',
      barColor: '#C85A4A',
      rank: ALERT_RANK.exceeded,
    };
  }
  if (exactPct >= 100) {
    return {
      level: 'limit_100',
      badgeLabel: 'Limit Reached',
      bgColor: '#FDECE2',
      borderColor: '#F0CBB4',
      textColor: '#BE5621',
      barColor: '#D97236',
      rank: ALERT_RANK.limit_100,
    };
  }
  if (exactPct >= 80) {
    return {
      level: 'caution_80',
      badgeLabel: '80% Caution',
      bgColor: '#FEF4DE',
      borderColor: '#EFD8A5',
      textColor: '#9E6408',
      barColor: '#D49A2A',
      rank: ALERT_RANK.caution_80,
    };
  }
  if (exactPct >= 50) {
    return {
      level: 'info_50',
      badgeLabel: '50% Used',
      bgColor: '#E8F2F3',
      borderColor: '#C4DBE0',
      textColor: '#25606A',
      barColor: '#3B828E',
      rank: ALERT_RANK.info_50,
    };
  }
  return {
    level: 'none',
    badgeLabel: 'On Track',
    bgColor: '#E7F1EE',
    borderColor: '#C5DDD6',
    textColor: '#0F5C4D',
    barColor: '#0F5C4D',
    rank: ALERT_RANK.none,
  };
}

export function shouldShowThresholdAlert(
  currentLevel: BudgetAlertLevel,
  acknowledgedLevel: BudgetAlertLevel | undefined
): boolean {
  if (currentLevel === 'none') return false;
  const prevRank = acknowledgedLevel ? ALERT_RANK[acknowledgedLevel] : 0;
  return ALERT_RANK[currentLevel] > prevRank;
}

export function getSumOfCategoryBudgets(budgets: Budget[]): number {
  return budgets.reduce((sum, b) => sum + b.limit, 0);
}

/**
 * Dynamically calculates estimated completion date for a goal from its monthly contribution
 * (or uses explicit targetDate when set without a monthly contribution).
 */
export function computeGoalCompletionLabel(
  goal: Pick<SavingsGoal, 'kind' | 'target' | 'saved' | 'monthlyContribution' | 'targetDate'>,
  cycle: BudgetCycleBounds,
  effectiveSaved: number,
  referenceDate: Date = new Date()
): string {
  if (goal.kind === 'monthly') {
    const [y, m, d] = cycle.nextReset.split('-').map(Number);
    const resetDate = new Date(y, (m ?? 1) - 1, d ?? 1);
    return `Resets ${formatDayMonth(resetDate)}`;
  }

  const remaining = Math.max(0, goal.target - effectiveSaved);
  if (remaining <= 0) {
    return 'Goal achieved';
  }

  if (goal.monthlyContribution && goal.monthlyContribution > 0) {
    const monthsNeeded = Math.ceil(remaining / goal.monthlyContribution);
    const projected = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + monthsNeeded, 1);
    return `Est. ${projected.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} (${monthsNeeded} mo)`;
  }

  if (goal.targetDate) {
    const [y, m, d] = goal.targetDate.split('-').map(Number);
    const deadline = new Date(y, (m ?? 1) - 1, d ?? 1);
    return `Target ${deadline.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
  }

  return 'No deadline set';
}

export const GOAL_MILESTONES = [25, 50, 75, 100] as const;
