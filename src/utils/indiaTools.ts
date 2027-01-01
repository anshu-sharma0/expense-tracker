import type { RecurringItem, UdhaarEntry } from '@/types/finance';

export function getUdhaarPaidAmount(entry: UdhaarEntry): number {
  const sum = entry.repayments.reduce((s, r) => s + r.amount, 0);
  if (entry.settled) return Math.max(entry.amount, sum);
  return Math.min(entry.amount, sum);
}

export function getUdhaarRemainingAmount(entry: UdhaarEntry): number {
  if (entry.settled) return 0;
  return Math.max(0, Math.round((entry.amount - getUdhaarPaidAmount(entry)) * 100) / 100);
}

export interface PersonUdhaarSummary {
  person: string;
  toReceive: number;
  toPay: number;
  /** Positive = they owe you overall; Negative = you owe them overall */
  net: number;
  entries: UdhaarEntry[];
  pendingCount: number;
}

/**
 * Groups Udhaar ledger strictly by person (case-insensitive) without ever touching personal expenses.
 */
export function groupUdhaarByPerson(entries: UdhaarEntry[]): PersonUdhaarSummary[] {
  const map = new Map<string, PersonUdhaarSummary>();

  for (const entry of entries) {
    const key = entry.person.trim().toLowerCase();
    let group = map.get(key);
    if (!group) {
      group = {
        person: entry.person.trim(),
        toReceive: 0,
        toPay: 0,
        net: 0,
        entries: [],
        pendingCount: 0,
      };
      map.set(key, group);
    }

    const remaining = getUdhaarRemainingAmount(entry);
    if (remaining > 0) {
      group.pendingCount += 1;
      if (entry.direction === 'lent') {
        group.toReceive += remaining;
      } else {
        group.toPay += remaining;
      }
    }
    group.net = Math.round((group.toReceive - group.toPay) * 100) / 100;
    group.entries.push(entry);
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.pendingCount > 0 && b.pendingCount === 0) return -1;
    if (a.pendingCount === 0 && b.pendingCount > 0) return 1;
    return Math.abs(b.net) - Math.abs(a.net);
  });
}

export function getMonthlyEquivalent(item: Pick<RecurringItem, 'amount' | 'frequency'>): number {
  if (item.frequency === 'weekly') return (item.amount * 52) / 12;
  if (item.frequency === 'yearly') return item.amount / 12;
  return item.amount;
}

export interface RecurringMonthlySummary {
  subscriptionsMonthly: number;
  subscriptionsCount: number;
  emisMonthly: number;
  billsMonthly: number;
  sipsMonthly: number;
  totalOutflowMonthly: number;
}

export function computeRecurringSummary(items: RecurringItem[]): RecurringMonthlySummary {
  let subscriptionsMonthly = 0;
  let subscriptionsCount = 0;
  let emisMonthly = 0;
  let billsMonthly = 0;
  let sipsMonthly = 0;

  for (const item of items) {
    if (!item.active) continue;
    const eq = getMonthlyEquivalent(item);
    if (item.kind === 'subscription') {
      subscriptionsMonthly += eq;
      subscriptionsCount += 1;
    } else if (item.kind === 'emi') {
      emisMonthly += eq;
    } else if (item.kind === 'bill') {
      billsMonthly += eq;
    } else if (item.kind === 'sip') {
      sipsMonthly += eq;
    }
  }

  return {
    subscriptionsMonthly: Math.round(subscriptionsMonthly),
    subscriptionsCount,
    emisMonthly: Math.round(emisMonthly),
    billsMonthly: Math.round(billsMonthly),
    sipsMonthly: Math.round(sipsMonthly),
    totalOutflowMonthly: Math.round(subscriptionsMonthly + emisMonthly + billsMonthly),
  };
}

export function getDueReminderMeta(
  dueDateKey: string,
  referenceDate: Date = new Date()
): { label: string; tone: 'overdue' | 'soon' | 'normal'; daysDiff: number } {
  const [y, m, d] = dueDateKey.split('-').map(Number);
  const due = new Date(y, (m ?? 1) - 1, d ?? 1);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const daysDiff = Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

  if (daysDiff < 0) {
    return { label: `${Math.abs(daysDiff)}d overdue`, tone: 'overdue', daysDiff };
  }
  if (daysDiff === 0) {
    return { label: 'Due today', tone: 'soon', daysDiff };
  }
  if (daysDiff <= 5) {
    return { label: `Due in ${daysDiff}d`, tone: 'soon', daysDiff };
  }
  return { label: `In ${daysDiff}d`, tone: 'normal', daysDiff };
}
