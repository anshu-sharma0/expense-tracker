import { MONEY_SCHEMA_VERSION } from '@/store/storageSchema';
import { MoneyState } from '@/types/finance';
import { CURRENCIES } from '@/utils/format';

/**
 * Clean empty initial state — zero predefault accounts, balances, categories,
 * transactions, budgets, goals, udhaar entries, recurring schedules, or tags.
 */
export function createEmptyState(): MoneyState {
  const nowIso = new Date().toISOString();

  return {
    schemaVersion: MONEY_SCHEMA_VERSION,
    updatedAt: nowIso,
    hideAmounts: false,
    currency: CURRENCIES.INR,
    accounts: [],
    categories: [],
    savedTags: [],
    monthStartDay: 1,
    overallMonthlyBudget: 0,
    acknowledgedBudgetAlerts: {},
    transactions: [],
    budgets: [],
    goals: [],
    udhaar: [],
    recurring: [],
  };
}
