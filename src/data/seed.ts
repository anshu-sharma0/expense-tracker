import { MONEY_SCHEMA_VERSION } from '@/store/storageSchema';
import { Colors } from '@/theme/tokens';
import {
  Account,
  Budget,
  Category,
  MoneyState,
  RecurringItem,
  SavingsGoal,
  Transaction,
  UdhaarEntry,
} from '@/types/finance';
import { CURRENCIES, addDays, toDateKey } from '@/utils/format';

export const DEFAULT_SAVED_TAGS = ['GoaTrip', 'Reimbursable', 'Office', 'Home', 'Family'];

/**
 * Clean Parent -> Sub-Category hierarchy with soft pastel tints.
 * Note: Need vs Want is NEVER a category — it is a separate toggle on transactions.
 */
export const SEED_CATEGORIES: Category[] = [
  // 1. Food & Dining
  { id: 'cat_food_parent', name: 'Food & Dining', type: 'expense', icon: 'food', color: Colors.terracotta, tint: '#FBECE9' },
  { id: 'cat_food_groceries', name: 'Groceries', type: 'expense', parentId: 'cat_food_parent', icon: 'groceries', color: '#3E7A61', tint: '#EAF2EE' },
  { id: 'cat_food_dining_out', name: 'Dining Out', type: 'expense', parentId: 'cat_food_parent', icon: 'food', color: Colors.terracotta, tint: '#FBECE9' },
  { id: 'cat_food_delivery', name: 'Online Delivery', type: 'expense', parentId: 'cat_food_parent', icon: 'receipt', color: '#B4654A', tint: '#F8EFEA' },
  { id: 'cat_food_chai', name: 'Chai / Snacks', type: 'expense', parentId: 'cat_food_parent', icon: 'coffee', color: '#7D5A44', tint: '#F4EDE8' },

  // 2. Commute & Transport
  { id: 'cat_commute_parent', name: 'Commute & Transport', type: 'expense', icon: 'car', color: '#4B6580', tint: '#EBF0F5' },
  { id: 'cat_commute_fuel', name: 'Fuel', type: 'expense', parentId: 'cat_commute_parent', icon: 'fuel', color: '#4B6580', tint: '#EBF0F5' },
  { id: 'cat_commute_metro', name: 'Metro / Auto', type: 'expense', parentId: 'cat_commute_parent', icon: 'car', color: '#487478', tint: '#E8F2F2' },
  { id: 'cat_commute_cab', name: 'Cab', type: 'expense', parentId: 'cat_commute_parent', icon: 'car', color: '#5A6782', tint: '#EEF0F5' },

  // 3. Housing & Bills
  { id: 'cat_housing_parent', name: 'Housing & Bills', type: 'expense', icon: 'homeBill', color: '#6E5A7A', tint: '#F2EEF5' },
  { id: 'cat_housing_rent', name: 'Rent', type: 'expense', parentId: 'cat_housing_parent', icon: 'homeBill', color: '#6E5A7A', tint: '#F2EEF5' },
  { id: 'cat_housing_electricity', name: 'Electricity', type: 'expense', parentId: 'cat_housing_parent', icon: 'utility', color: Colors.goldDark, tint: '#F8F2E4' },
  { id: 'cat_housing_wifi', name: 'Wi-Fi / Mobile', type: 'expense', parentId: 'cat_housing_parent', icon: 'wifi', color: '#4B7180', tint: '#E9F1F4' },

  // 4. Health & Wellness
  { id: 'cat_health_parent', name: 'Health & Wellness', type: 'expense', icon: 'health', color: '#AE5B6B', tint: '#F7ECEE' },
  { id: 'cat_health_medicines', name: 'Medicines', type: 'expense', parentId: 'cat_health_parent', icon: 'health', color: '#AE5B6B', tint: '#F7ECEE' },
  { id: 'cat_health_doctor', name: 'Doctor', type: 'expense', parentId: 'cat_health_parent', icon: 'shield', color: '#9E5A68', tint: '#F6ECEE' },
  { id: 'cat_health_fitness', name: 'Fitness', type: 'expense', parentId: 'cat_health_parent', icon: 'fitness', color: '#4C7A68', tint: '#EAF2EF' },

  // 5. Shopping & Personal
  { id: 'cat_shopping_parent', name: 'Shopping & Personal', type: 'expense', icon: 'shopping', color: '#9D6E48', tint: '#F6EFE8' },

  // 6. Entertainment & Social
  { id: 'cat_entertainment_parent', name: 'Entertainment & Social', type: 'expense', icon: 'entertainment', color: '#6B7255', tint: '#EFF1EA' },
  { id: 'cat_ent_party', name: 'Party', type: 'expense', parentId: 'cat_entertainment_parent', icon: 'sparkle', color: '#9B6F4C', tint: '#F7EFE7' },
  { id: 'cat_ent_movies', name: 'Movies', type: 'expense', parentId: 'cat_entertainment_parent', icon: 'entertainment', color: '#6B7255', tint: '#EFF1EA' },
  { id: 'cat_ent_subs', name: 'Subscriptions', type: 'expense', parentId: 'cat_entertainment_parent', icon: 'repeat', color: '#5A6E7D', tint: '#ECF1F4' },

  // 7. Travel & Trips
  { id: 'cat_travel_parent', name: 'Travel & Trips', type: 'expense', icon: 'travel', color: '#2E6F78', tint: '#E8F2F3' },

  // 8. Gifts & Family
  { id: 'cat_gifts_parent', name: 'Gifts & Family', type: 'expense', icon: 'handshake', color: '#A8675A', tint: '#F7EEEC' },

  // 9. Education & Work
  { id: 'cat_edu_parent', name: 'Education & Work', type: 'expense', icon: 'education', color: '#4E6385', tint: '#ECF0F6' },

  // 10. Financial & Charges
  { id: 'cat_finance_parent', name: 'Financial & Charges', type: 'expense', icon: 'bank', color: '#706C62', tint: '#F2F0EC' },

  // Income Categories
  { id: 'cat_inc_salary', name: 'Salary', type: 'income', icon: 'salary', color: Colors.emerald, tint: Colors.emeraldLight },
  { id: 'cat_inc_freelance', name: 'Advisory / Freelance', type: 'income', icon: 'sparkle', color: Colors.goldDark, tint: Colors.goldLight },
  { id: 'cat_inc_dividend', name: 'Dividends & Interest', type: 'income', icon: 'trendingUp', color: '#2F6F62', tint: '#E8F2F0' },
  { id: 'cat_inc_other', name: 'Other Income', type: 'income', icon: 'incomeArrow', color: '#4D7269', tint: '#EBF2F0' },

  // Investment Categories (never counted as monthly expenses)
  { id: 'cat_inv_mf', name: 'Mutual Fund / SIP', type: 'investment', icon: 'trendingUp', color: Colors.goldDark, tint: Colors.goldLight },
  { id: 'cat_inv_stocks', name: 'Stocks & ETFs', type: 'investment', icon: 'savings', color: '#2E6F78', tint: '#E8F2F3' },
  { id: 'cat_inv_gold', name: 'Gold & Bonds', type: 'investment', icon: 'star', color: '#9D7B3B', tint: '#F8F2E4' },
];

export function createSeedAccounts(nowIso: string): Account[] {
  return [
    {
      id: 'acc_bank',
      name: 'Bank Savings',
      institution: 'HDFC Imperia',
      type: 'bank',
      balance: 284500,
      includeInTotalBalance: true,
      lastFour: '4821',
      icon: 'bank',
      accentColor: Colors.emerald,
      updatedAt: nowIso,
    },
    {
      id: 'acc_cash',
      name: 'Cash',
      institution: 'On Hand',
      type: 'cash',
      balance: 11200,
      includeInTotalBalance: true,
      icon: 'cash',
      accentColor: Colors.goldDark,
      updatedAt: nowIso,
    },
    {
      id: 'acc_credit',
      name: 'Credit Card',
      institution: 'HDFC Infinia',
      type: 'credit',
      balance: -18450,
      includeInTotalBalance: true,
      lastFour: '3059',
      creditLimit: 250000,
      billingDate: 18,
      dueDate: 5,
      icon: 'card',
      accentColor: Colors.terracotta,
      updatedAt: nowIso,
    },
    {
      id: 'acc_wallet',
      name: 'Digital Wallet',
      institution: 'UPI Lite / Paytm',
      type: 'wallet',
      balance: 4850,
      includeInTotalBalance: true,
      icon: 'wallet',
      accentColor: '#3C6E71',
      updatedAt: nowIso,
    },
    {
      id: 'acc_invest',
      name: 'Investments',
      institution: 'Mutual Fund / SIP',
      type: 'investment',
      balance: 165000,
      includeInTotalBalance: true,
      icon: 'trendingUp',
      accentColor: Colors.goldDark,
      updatedAt: nowIso,
    },
  ];
}

export function createSeedState(): MoneyState {
  const now = new Date();
  const nowIso = now.toISOString();
  const daysAgo = (n: number) => toDateKey(addDays(now, -n));
  const daysAhead = (n: number) => toDateKey(addDays(now, n));
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthDate = (day: number) => {
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const maxDay = new Date(pm.getFullYear(), pm.getMonth() + 1, 0).getDate();
    return toDateKey(new Date(pm.getFullYear(), pm.getMonth(), Math.min(day, maxDay)));
  };
  const onDayOfMonth = (day: number) => {
    const safeDay = Math.min(day, Math.max(1, now.getDate()));
    return toDateKey(new Date(now.getFullYear(), now.getMonth(), safeDay));
  };

  const transactions: Transaction[] = [
    {
      id: 'tx_1',
      type: 'expense',
      amount: 180,
      categoryId: 'cat_food_chai',
      parentCategoryId: 'cat_food_parent',
      accountId: 'acc_wallet',
      spendIntent: 'want',
      tags: ['Office'],
      title: 'Evening Chai & Samosa',
      note: 'Quick break downstairs',
      date: daysAgo(0),
      createdAt: addDays(now, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_2',
      type: 'expense',
      amount: 2850,
      categoryId: 'cat_food_groceries',
      parentCategoryId: 'cat_food_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: ['Home'],
      title: 'Fresh Market Groceries',
      note: 'Weekly produce & staples',
      date: daysAgo(0),
      createdAt: addDays(now, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_3',
      type: 'income',
      amount: 145000,
      categoryId: 'cat_inc_salary',
      accountId: 'acc_bank',
      tags: [],
      title: 'Monthly Salary',
      note: 'Direct deposit · Studio Corp',
      date: onDayOfMonth(1),
      createdAt: monthStart.toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4',
      type: 'expense',
      amount: 34000,
      categoryId: 'cat_housing_rent',
      parentCategoryId: 'cat_housing_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: ['Home'],
      title: 'Apartment Rent',
      note: 'Monthly lease transfer',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4b',
      type: 'expense',
      amount: 3200,
      categoryId: 'cat_health_fitness',
      parentCategoryId: 'cat_health_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: [],
      title: 'Fitness Studio Renewal',
      note: 'Monthly wellness pass',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4c',
      type: 'expense',
      amount: 1200,
      categoryId: 'cat_commute_metro',
      parentCategoryId: 'cat_commute_parent',
      accountId: 'acc_wallet',
      spendIntent: 'need',
      tags: ['Office'],
      title: 'Metro Card Top-up',
      note: 'Monthly commute pass',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4d',
      type: 'expense',
      amount: 1800,
      categoryId: 'cat_ent_subs',
      parentCategoryId: 'cat_entertainment_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: [],
      title: 'Streaming & Music Bundle',
      note: 'Monthly entertainment plan',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4e',
      type: 'expense',
      amount: 1500,
      categoryId: 'cat_shopping_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: [],
      title: 'Daily Essentials & Care',
      note: 'Skincare refill',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_4f',
      type: 'expense',
      amount: 500,
      categoryId: 'cat_edu_parent',
      accountId: 'acc_wallet',
      spendIntent: 'need',
      tags: ['Office'],
      title: 'Reading Newsletter',
      note: 'Product research digest',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_5',
      type: 'investment',
      amount: 25000,
      categoryId: 'cat_inv_mf',
      accountId: 'acc_bank',
      toAccountId: 'acc_invest',
      tags: [],
      title: 'Nifty 50 Index SIP',
      note: 'Monthly automated investment',
      date: onDayOfMonth(1),
      createdAt: addDays(monthStart, 0).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_6',
      type: 'expense',
      amount: 4200,
      categoryId: 'cat_food_dining_out',
      parentCategoryId: 'cat_food_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: ['Family'],
      title: 'Burma Burma Dinner',
      note: 'Weekend dinner out',
      date: daysAgo(1),
      createdAt: addDays(now, -1).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_7',
      type: 'refund',
      amount: 950,
      categoryId: 'cat_food_delivery',
      parentCategoryId: 'cat_food_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: [],
      title: 'Order Cancellation Refund',
      note: 'Reduces Food & Dining net spend',
      date: daysAgo(1),
      createdAt: addDays(now, -1).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_8',
      type: 'expense',
      amount: 1280,
      categoryId: 'cat_commute_cab',
      parentCategoryId: 'cat_commute_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: ['Reimbursable', 'Office'],
      title: 'Uber Premier',
      note: 'Client site visit',
      date: daysAgo(2),
      createdAt: addDays(now, -2).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_9',
      type: 'transfer',
      amount: 12000,
      accountId: 'acc_bank',
      toAccountId: 'acc_credit',
      tags: [],
      title: 'Credit Card Bill Pay',
      note: 'Self-transfer · Net flow ₹0',
      date: daysAgo(3),
      createdAt: addDays(now, -3).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_10',
      type: 'income',
      amount: 28000,
      categoryId: 'cat_inc_freelance',
      accountId: 'acc_bank',
      tags: [],
      title: 'Design Advisory',
      note: 'Product strategy retainer',
      date: daysAgo(3),
      createdAt: addDays(now, -3).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_11',
      type: 'expense',
      amount: 6950,
      categoryId: 'cat_shopping_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: [],
      title: 'Linen Overshirt',
      note: 'Capsule wardrobe refresh',
      date: daysAgo(4),
      createdAt: addDays(now, -4).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_12',
      type: 'expense',
      amount: 2450,
      categoryId: 'cat_housing_electricity',
      parentCategoryId: 'cat_housing_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: ['Home'],
      title: 'Electricity Bill',
      note: 'Monthly BESCOM statement',
      date: daysAgo(5),
      createdAt: addDays(now, -5).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_13',
      type: 'expense',
      amount: 3200,
      categoryId: 'cat_health_fitness',
      parentCategoryId: 'cat_health_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: [],
      title: 'Pilates Studio Pass',
      note: '4-session reformer pack',
      date: daysAgo(6),
      createdAt: addDays(now, -6).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'tx_14',
      type: 'expense',
      amount: 8400,
      categoryId: 'cat_travel_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: ['GoaTrip'],
      title: 'Goa Boutique Stay',
      note: 'Booking deposit',
      date: daysAgo(8),
      createdAt: addDays(now, -8).toISOString(),
      updatedAt: nowIso,
    },
    // Previous-month day-1 baseline entries so MTD vs last month comparison is immediately meaningful
    {
      id: 'tx_prev_1',
      type: 'expense',
      amount: 13630,
      categoryId: 'cat_food_dining_out',
      parentCategoryId: 'cat_food_parent',
      accountId: 'acc_credit',
      spendIntent: 'want',
      tags: [],
      title: 'Last Month Start Spend',
      note: 'Baseline comparison entry',
      date: prevMonthDate(1),
      createdAt: `${prevMonthDate(1)}T19:00:00.000Z`,
      updatedAt: nowIso,
    },
    {
      id: 'tx_prev_2',
      type: 'expense',
      amount: 34000,
      categoryId: 'cat_housing_rent',
      parentCategoryId: 'cat_housing_parent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      tags: ['Home'],
      title: 'Previous Month Rent',
      note: 'Monthly lease transfer',
      date: prevMonthDate(1),
      createdAt: `${prevMonthDate(1)}T09:00:00.000Z`,
      updatedAt: nowIso,
    },
  ];

  transactions.sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
  );

  // Parent-level budgets automatically roll up all child sub-categories AND subtract refunds!
  // Sum = ₹53,600 vs overallMonthlyBudget ₹50,000 (triggers subtle over-allocation warning)
  // Demonstrates all 4 threshold tiers live on launch: 50% Info, 80% Caution, 100% Limit Reached, >100% Exceeded
  const budgets: Budget[] = [
    { id: 'b_health', categoryId: 'cat_health_parent', limit: 2800 },        // 114% -> Budget Exceeded by ₹400
    { id: 'b_ent', categoryId: 'cat_entertainment_parent', limit: 1800 },    // 100% -> Limit Reached
    { id: 'b_housing', categoryId: 'cat_housing_parent', limit: 35000 },     // 97%  -> 80% Caution
    { id: 'b_food', categoryId: 'cat_food_parent', limit: 5000 },            // 61%  -> 50% Info
    { id: 'b_commute', categoryId: 'cat_commute_parent', limit: 4000 },      // 30%  -> On Track
    { id: 'b_shopping', categoryId: 'cat_shopping_parent', limit: 5000 },    // 30%  -> On Track
  ];

  // Pre-configured starter savings goals per spec:
  // 1. Monthly Saving Goal: ₹10,000/month (auto-linked to current cycle's Total Savings, resets on monthStartDay)
  // 2. Emergency Fund Goal: ₹1,00,000 (cumulative tracker)
  const goals: SavingsGoal[] = [
    {
      id: 'goal_monthly_saving',
      name: 'Monthly Saving Goal',
      kind: 'monthly',
      target: 10000,
      saved: 0,
      monthlyContribution: 10000,
      icon: 'savings',
      note: 'Auto-linked to this month’s Total Savings',
    },
    {
      id: 'goal_emergency',
      name: 'Emergency Fund',
      kind: 'cumulative',
      target: 100000,
      saved: 62500,
      monthlyContribution: 10000,
      targetDate: daysAhead(120),
      icon: 'shield',
      note: 'Cumulative safety cushion',
    },
  ];

  const udhaar: UdhaarEntry[] = [
    {
      id: 'ud_1',
      person: 'Rohan Mehta',
      amount: 12500,
      direction: 'lent',
      dueDate: daysAhead(6),
      note: 'Goa villa split',
      settled: false,
      createdAt: daysAgo(12),
    },
    {
      id: 'ud_2',
      person: 'Ananya Nair',
      amount: 4800,
      direction: 'lent',
      dueDate: daysAhead(14),
      note: 'Concert tickets',
      settled: false,
      createdAt: daysAgo(5),
    },
    {
      id: 'ud_3',
      person: 'Kabir Sharma',
      amount: 3200,
      direction: 'borrowed',
      dueDate: daysAhead(4),
      note: 'Shared cab & dinner',
      settled: false,
      createdAt: daysAgo(3),
    },
    {
      id: 'ud_4',
      person: 'Meera Kapoor',
      amount: 7500,
      direction: 'lent',
      note: 'Design books order',
      settled: true,
      createdAt: daysAgo(29),
    },
  ];

  const recurring: RecurringItem[] = [
    {
      id: 'rec_rent',
      title: 'Apartment Rent',
      amount: 34000,
      type: 'expense',
      categoryId: 'cat_housing_rent',
      accountId: 'acc_bank',
      spendIntent: 'need',
      frequency: 'monthly',
      nextDueDate: daysAhead(2),
      active: true,
      autoPay: false,
    },
    {
      id: 'rec_sip',
      title: 'Nifty 50 Index SIP',
      amount: 25000,
      type: 'investment',
      categoryId: 'cat_inv_mf',
      accountId: 'acc_bank',
      toAccountId: 'acc_invest',
      frequency: 'monthly',
      nextDueDate: daysAhead(5),
      active: true,
      autoPay: true,
    },
    {
      id: 'rec_wifi',
      title: 'Wi-Fi & Mobile Plan',
      amount: 1799,
      type: 'expense',
      categoryId: 'cat_housing_wifi',
      accountId: 'acc_credit',
      spendIntent: 'need',
      frequency: 'monthly',
      nextDueDate: daysAhead(7),
      active: true,
      autoPay: true,
    },
    {
      id: 'rec_salary',
      title: 'Monthly Salary',
      amount: 145000,
      type: 'income',
      categoryId: 'cat_inc_salary',
      accountId: 'acc_bank',
      frequency: 'monthly',
      nextDueDate: daysAhead(28),
      active: true,
      autoPay: true,
    },
  ];

  return {
    schemaVersion: MONEY_SCHEMA_VERSION,
    updatedAt: nowIso,
    hideAmounts: false,
    currency: CURRENCIES.INR,
    accounts: createSeedAccounts(nowIso),
    categories: SEED_CATEGORIES,
    savedTags: DEFAULT_SAVED_TAGS,
    monthStartDay: 1,
    overallMonthlyBudget: 50000,
    acknowledgedBudgetAlerts: {},
    transactions,
    budgets,
    goals,
    udhaar,
    recurring,
  };
}
