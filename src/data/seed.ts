import { MONEY_SCHEMA_VERSION } from '@/store/storageSchema';
import { Colors } from '@/theme/tokens';
import { Category, MoneyState } from '@/types/finance';
import { CURRENCIES } from '@/utils/format';

/**
 * Neutral default starter categories — zero balances, accounts, transactions,
 * budgets, goals, udhaar entries, recurring schedules, or tags.
 */
export const DEFAULT_CATEGORIES: Category[] = [
  // 12 Default Expense Categories
  { id: 'cat_food_drinks', name: 'Food & Drinks', type: 'expense', icon: 'food', color: Colors.terracotta, tint: '#FBECE9' },
  { id: 'cat_transport', name: 'Transport', type: 'expense', icon: 'car', color: '#4B6580', tint: '#EBF0F5' },
  { id: 'cat_household', name: 'Household', type: 'expense', icon: 'homeBill', color: '#6E5A7A', tint: '#F2EEF5' },
  { id: 'cat_groceries', name: 'Groceries', type: 'expense', icon: 'groceries', color: '#3E7A61', tint: '#EAF2EE' },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', icon: 'shopping', color: '#9D6E48', tint: '#F6EFE8' },
  { id: 'cat_health', name: 'Health', type: 'expense', icon: 'health', color: '#AE5B6B', tint: '#F7ECEE' },
  { id: 'cat_apparel', name: 'Apparel', type: 'expense', icon: 'apparel', color: '#8A6577', tint: '#F5EDF1' },
  { id: 'cat_funtime', name: 'Funtime', type: 'expense', icon: 'entertainment', color: '#6B7255', tint: '#EFF1EA' },
  { id: 'cat_gifts', name: 'Gifts', type: 'expense', icon: 'gift', color: '#A8675A', tint: '#F7EEEC' },
  { id: 'cat_bills', name: 'Bills', type: 'expense', icon: 'utility', color: Colors.goldDark, tint: '#F8F2E4' },
  { id: 'cat_fuel', name: 'Fuel', type: 'expense', icon: 'fuel', color: '#487478', tint: '#E8F2F2' },
  { id: 'cat_other_exp', name: 'Other', type: 'expense', icon: 'other', color: '#706C62', tint: '#F2F0EC' },

  // Minimal Starter Income Categories
  { id: 'cat_inc_salary', name: 'Salary', type: 'income', icon: 'salary', color: Colors.emerald, tint: Colors.emeraldLight },
  { id: 'cat_inc_freelance', name: 'Freelance', type: 'income', icon: 'sparkle', color: Colors.goldDark, tint: Colors.goldLight },
  { id: 'cat_inc_other', name: 'Other', type: 'income', icon: 'other', color: '#4D7269', tint: '#EBF2F0' },

  // Minimal Starter Investment Categories
  { id: 'cat_inv_mf', name: 'Mutual Fund / SIP', type: 'investment', icon: 'trendingUp', color: Colors.goldDark, tint: Colors.goldLight },
  { id: 'cat_inv_stocks', name: 'Stocks', type: 'investment', icon: 'savings', color: '#2E6F78', tint: '#E8F2F3' },
  { id: 'cat_inv_other', name: 'Other', type: 'investment', icon: 'other', color: '#706C62', tint: '#F2F0EC' },
];

/**
 * Clean empty initial state with only default category labels (zero fake money/data).
 */
export function createEmptyState(): MoneyState {
  const nowIso = new Date().toISOString();

  return {
    schemaVersion: MONEY_SCHEMA_VERSION,
    updatedAt: nowIso,
    hideAmounts: false,
    currency: CURRENCIES.INR,
    accounts: [],
    categories: DEFAULT_CATEGORIES,
    categoriesSeeded: true,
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
