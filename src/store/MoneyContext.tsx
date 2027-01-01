import React, { createContext, useCallback, useContext, useMemo, useReducer } from 'react';

import { createSeedState } from '@/data/seed';
import {
  Account,
  AccountingPeriodMetrics,
  Budget,
  Category,
  CurrencyConfig,
  MoneyState,
  RecurringItem,
  SavingsGoal,
  Transaction,
  UdhaarEntry,
} from '@/types/finance';
import {
  applyTransactionToAccounts,
  computePeriodMetrics,
  computeTotalNetWorth,
  normalizeTag,
  normalizeTags,
  resolveCategoryHierarchy,
} from '@/utils/accounting';
import { CURRENCIES, generateId, getMonthKey, toDateKey } from '@/utils/format';

type NewTransactionInput = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'tags'> & {
  tags?: string[];
};

type NewAccountInput = Omit<Account, 'id' | 'updatedAt'>;
type UpdateAccountInput = Partial<Omit<Account, 'id' | 'updatedAt'>>;

type Action =
  | { type: 'TOGGLE_HIDE_AMOUNTS' }
  | { type: 'SET_CURRENCY'; code: CurrencyConfig['code'] }
  | { type: 'ADD_TRANSACTION'; tx: NewTransactionInput }
  | { type: 'DELETE_TRANSACTION'; id: string }
  | { type: 'ADD_ACCOUNT'; account: NewAccountInput }
  | { type: 'UPDATE_ACCOUNT'; id: string; patch: UpdateAccountInput }
  | { type: 'TOGGLE_ACCOUNT_IN_TOTAL'; id: string }
  | { type: 'DELETE_ACCOUNT'; id: string }
  | { type: 'ADD_CATEGORY'; category: Omit<Category, 'id'> }
  | { type: 'ADD_SAVED_TAG'; tag: string }
  | { type: 'UPSERT_BUDGET'; categoryId: string; limit: number }
  | { type: 'DELETE_BUDGET'; id: string }
  | { type: 'ADD_GOAL'; goal: Omit<SavingsGoal, 'id'> }
  | { type: 'CONTRIBUTE_GOAL'; id: string; amount: number }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_UDHAAR'; entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled'> }
  | { type: 'TOGGLE_SETTLE_UDHAAR'; id: string }
  | { type: 'DELETE_UDHAAR'; id: string }
  | { type: 'ADD_RECURRING'; item: Omit<RecurringItem, 'id'> }
  | { type: 'TOGGLE_RECURRING'; id: string }
  | { type: 'LOG_RECURRING'; id: string }
  | { type: 'DELETE_RECURRING'; id: string }
  | { type: 'HYDRATE_STATE'; snapshot: MoneyState };

function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
  );
}

function reducer(state: MoneyState, action: Action): MoneyState {
  const nowIso = new Date().toISOString();

  switch (action.type) {
    case 'HYDRATE_STATE':
      return action.snapshot;

    case 'TOGGLE_HIDE_AMOUNTS':
      return { ...state, hideAmounts: !state.hideAmounts, updatedAt: nowIso };

    case 'SET_CURRENCY':
      return { ...state, currency: CURRENCIES[action.code], updatedAt: nowIso };

    case 'ADD_TRANSACTION': {
      const { parentCategoryId } = resolveCategoryHierarchy(action.tx.categoryId, state.categories);
      const cleanedTags = normalizeTags(action.tx.tags ?? []);
      const tx: Transaction = {
        ...action.tx,
        id: generateId('tx'),
        amount: Math.abs(action.tx.amount),
        parentCategoryId: action.tx.parentCategoryId ?? parentCategoryId,
        tags: cleanedTags,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const nextSavedTags = normalizeTags([...state.savedTags, ...cleanedTags]);

      return {
        ...state,
        updatedAt: nowIso,
        savedTags: nextSavedTags,
        accounts: applyTransactionToAccounts(state.accounts, tx, 1, nowIso),
        transactions: sortTransactions([tx, ...state.transactions]),
      };
    }

    case 'DELETE_TRANSACTION': {
      const existing = state.transactions.find((t) => t.id === action.id);
      if (!existing) return state;
      return {
        ...state,
        updatedAt: nowIso,
        accounts: applyTransactionToAccounts(state.accounts, existing, -1, nowIso),
        transactions: state.transactions.filter((t) => t.id !== action.id),
      };
    }

    case 'ADD_ACCOUNT':
      return {
        ...state,
        updatedAt: nowIso,
        accounts: [
          ...state.accounts,
          { ...action.account, id: generateId('acc'), updatedAt: nowIso },
        ],
      };

    case 'UPDATE_ACCOUNT':
      return {
        ...state,
        updatedAt: nowIso,
        accounts: state.accounts.map((acc) =>
          acc.id === action.id ? { ...acc, ...action.patch, updatedAt: nowIso } : acc
        ),
      };

    case 'TOGGLE_ACCOUNT_IN_TOTAL':
      return {
        ...state,
        updatedAt: nowIso,
        accounts: state.accounts.map((acc) =>
          acc.id === action.id
            ? { ...acc, includeInTotalBalance: !acc.includeInTotalBalance, updatedAt: nowIso }
            : acc
        ),
      };

    case 'DELETE_ACCOUNT':
      return {
        ...state,
        updatedAt: nowIso,
        accounts: state.accounts.filter((a) => a.id !== action.id),
      };

    case 'ADD_CATEGORY':
      return {
        ...state,
        updatedAt: nowIso,
        categories: [
          ...state.categories,
          { ...action.category, id: generateId('cat'), isCustom: true },
        ],
      };

    case 'ADD_SAVED_TAG': {
      const clean = normalizeTag(action.tag);
      if (!clean) return state;
      return {
        ...state,
        updatedAt: nowIso,
        savedTags: normalizeTags([...state.savedTags, clean]),
      };
    }

    case 'UPSERT_BUDGET': {
      const existing = state.budgets.find((b) => b.categoryId === action.categoryId);
      if (existing) {
        return {
          ...state,
          updatedAt: nowIso,
          budgets: state.budgets.map((b) =>
            b.categoryId === action.categoryId ? { ...b, limit: action.limit } : b
          ),
        };
      }
      const created: Budget = {
        id: generateId('b'),
        categoryId: action.categoryId,
        limit: action.limit,
      };
      return { ...state, updatedAt: nowIso, budgets: [...state.budgets, created] };
    }

    case 'DELETE_BUDGET':
      return {
        ...state,
        updatedAt: nowIso,
        budgets: state.budgets.filter((b) => b.id !== action.id),
      };

    case 'ADD_GOAL':
      return {
        ...state,
        updatedAt: nowIso,
        goals: [...state.goals, { ...action.goal, id: generateId('goal') }],
      };

    case 'CONTRIBUTE_GOAL':
      return {
        ...state,
        updatedAt: nowIso,
        goals: state.goals.map((g) =>
          g.id === action.id
            ? { ...g, saved: Math.max(0, Math.min(g.target * 2, g.saved + action.amount)) }
            : g
        ),
      };

    case 'DELETE_GOAL':
      return {
        ...state,
        updatedAt: nowIso,
        goals: state.goals.filter((g) => g.id !== action.id),
      };

    case 'ADD_UDHAAR': {
      const entry: UdhaarEntry = {
        ...action.entry,
        id: generateId('ud'),
        settled: false,
        createdAt: toDateKey(new Date()),
      };
      return { ...state, updatedAt: nowIso, udhaar: [entry, ...state.udhaar] };
    }

    case 'TOGGLE_SETTLE_UDHAAR':
      return {
        ...state,
        updatedAt: nowIso,
        udhaar: state.udhaar.map((u) => (u.id === action.id ? { ...u, settled: !u.settled } : u)),
      };

    case 'DELETE_UDHAAR':
      return {
        ...state,
        updatedAt: nowIso,
        udhaar: state.udhaar.filter((u) => u.id !== action.id),
      };

    case 'ADD_RECURRING':
      return {
        ...state,
        updatedAt: nowIso,
        recurring: [{ ...action.item, id: generateId('rec') }, ...state.recurring],
      };

    case 'TOGGLE_RECURRING':
      return {
        ...state,
        updatedAt: nowIso,
        recurring: state.recurring.map((r) => (r.id === action.id ? { ...r, active: !r.active } : r)),
      };

    case 'LOG_RECURRING': {
      const item = state.recurring.find((r) => r.id === action.id);
      if (!item) return state;
      const { parentCategoryId } = resolveCategoryHierarchy(item.categoryId, state.categories);
      const tx: Transaction = {
        id: generateId('tx'),
        type: item.type,
        amount: item.amount,
        categoryId: item.categoryId,
        parentCategoryId,
        accountId: item.accountId,
        toAccountId: item.toAccountId,
        spendIntent: item.type === 'expense' ? item.spendIntent ?? 'need' : undefined,
        tags: ['Recurring'],
        title: item.title,
        note: `Recurring · ${item.frequency}`,
        date: toDateKey(new Date()),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const due = new Date(item.nextDueDate);
      if (item.frequency === 'monthly') due.setMonth(due.getMonth() + 1);
      else if (item.frequency === 'weekly') due.setDate(due.getDate() + 7);
      else due.setFullYear(due.getFullYear() + 1);

      return {
        ...state,
        updatedAt: nowIso,
        accounts: applyTransactionToAccounts(state.accounts, tx, 1, nowIso),
        transactions: sortTransactions([tx, ...state.transactions]),
        recurring: state.recurring.map((r) =>
          r.id === action.id ? { ...r, nextDueDate: toDateKey(due) } : r
        ),
      };
    }

    case 'DELETE_RECURRING':
      return {
        ...state,
        updatedAt: nowIso,
        recurring: state.recurring.filter((r) => r.id !== action.id),
      };

    default:
      return state;
  }
}

interface MoneyContextValue {
  state: MoneyState;
  totalNetWorth: number;
  monthMetrics: AccountingPeriodMetrics;
  monthIncome: number;
  monthExpense: number;
  monthInvestments: number;
  monthNet: number;
  spentByCategory: Record<string, number>;
  getCategory: (id?: string) => Category | undefined;
  getParentCategory: (id?: string) => Category | undefined;
  getSubCategories: (parentId: string) => Category[];
  getCategoryDisplayLabel: (categoryId?: string) => string;
  getAccount: (id?: string) => Account | undefined;
  toggleHideAmounts: () => void;
  setCurrency: (code: CurrencyConfig['code']) => void;
  addTransaction: (tx: NewTransactionInput) => void;
  deleteTransaction: (id: string) => void;
  addAccount: (account: NewAccountInput) => void;
  updateAccount: (id: string, patch: UpdateAccountInput) => void;
  toggleAccountInTotal: (id: string) => void;
  deleteAccount: (id: string) => void;
  addCategory: (category: Omit<Category, 'id'>) => void;
  addSavedTag: (tag: string) => void;
  upsertBudget: (categoryId: string, limit: number) => void;
  deleteBudget: (id: string) => void;
  addGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  contributeGoal: (id: string, amount: number) => void;
  deleteGoal: (id: string) => void;
  addUdhaar: (entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled'>) => void;
  toggleSettleUdhaar: (id: string) => void;
  deleteUdhaar: (id: string) => void;
  addRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  toggleRecurring: (id: string) => void;
  logRecurring: (id: string) => void;
  deleteRecurring: (id: string) => void;
  hydrateState: (snapshot: MoneyState) => void;
}

const MoneyContext = createContext<MoneyContextValue | null>(null);

export function MoneyProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createSeedState);

  const toggleHideAmounts = useCallback(() => dispatch({ type: 'TOGGLE_HIDE_AMOUNTS' }), []);
  const setCurrency = useCallback(
    (code: CurrencyConfig['code']) => dispatch({ type: 'SET_CURRENCY', code }),
    []
  );
  const addTransaction = useCallback(
    (tx: NewTransactionInput) => dispatch({ type: 'ADD_TRANSACTION', tx }),
    []
  );
  const deleteTransaction = useCallback((id: string) => dispatch({ type: 'DELETE_TRANSACTION', id }), []);
  const addAccount = useCallback((account: NewAccountInput) => dispatch({ type: 'ADD_ACCOUNT', account }), []);
  const updateAccount = useCallback(
    (id: string, patch: UpdateAccountInput) => dispatch({ type: 'UPDATE_ACCOUNT', id, patch }),
    []
  );
  const toggleAccountInTotal = useCallback(
    (id: string) => dispatch({ type: 'TOGGLE_ACCOUNT_IN_TOTAL', id }),
    []
  );
  const deleteAccount = useCallback((id: string) => dispatch({ type: 'DELETE_ACCOUNT', id }), []);
  const addCategory = useCallback(
    (category: Omit<Category, 'id'>) => dispatch({ type: 'ADD_CATEGORY', category }),
    []
  );
  const addSavedTag = useCallback((tag: string) => dispatch({ type: 'ADD_SAVED_TAG', tag }), []);
  const upsertBudget = useCallback(
    (categoryId: string, limit: number) => dispatch({ type: 'UPSERT_BUDGET', categoryId, limit }),
    []
  );
  const deleteBudget = useCallback((id: string) => dispatch({ type: 'DELETE_BUDGET', id }), []);
  const addGoal = useCallback((goal: Omit<SavingsGoal, 'id'>) => dispatch({ type: 'ADD_GOAL', goal }), []);
  const contributeGoal = useCallback(
    (id: string, amount: number) => dispatch({ type: 'CONTRIBUTE_GOAL', id, amount }),
    []
  );
  const deleteGoal = useCallback((id: string) => dispatch({ type: 'DELETE_GOAL', id }), []);
  const addUdhaar = useCallback(
    (entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled'>) => dispatch({ type: 'ADD_UDHAAR', entry }),
    []
  );
  const toggleSettleUdhaar = useCallback(
    (id: string) => dispatch({ type: 'TOGGLE_SETTLE_UDHAAR', id }),
    []
  );
  const deleteUdhaar = useCallback((id: string) => dispatch({ type: 'DELETE_UDHAAR', id }), []);
  const addRecurring = useCallback(
    (item: Omit<RecurringItem, 'id'>) => dispatch({ type: 'ADD_RECURRING', item }),
    []
  );
  const toggleRecurring = useCallback((id: string) => dispatch({ type: 'TOGGLE_RECURRING', id }), []);
  const logRecurring = useCallback((id: string) => dispatch({ type: 'LOG_RECURRING', id }), []);
  const deleteRecurring = useCallback((id: string) => dispatch({ type: 'DELETE_RECURRING', id }), []);
  const hydrateState = useCallback(
    (snapshot: MoneyState) => dispatch({ type: 'HYDRATE_STATE', snapshot }),
    []
  );

  const derived = useMemo(() => {
    const totalNetWorth = computeTotalNetWorth(state.accounts);
    const currentMonthKey = getMonthKey(new Date());
    const monthTransactions = state.transactions.filter((tx) => getMonthKey(tx.date) === currentMonthKey);
    const monthMetrics = computePeriodMetrics(monthTransactions, state.categories);

    const catMap = new Map(state.categories.map((c) => [c.id, c]));
    const accMap = new Map(state.accounts.map((a) => [a.id, a]));
    const subsByParent = new Map<string, Category[]>();
    for (const c of state.categories) {
      if (!c.parentId) continue;
      const list = subsByParent.get(c.parentId) ?? [];
      list.push(c);
      subsByParent.set(c.parentId, list);
    }

    const getCategory = (id?: string) => (id ? catMap.get(id) : undefined);
    const getParentCategory = (id?: string) => {
      if (!id) return undefined;
      const cat = catMap.get(id);
      if (!cat?.parentId) return undefined;
      return catMap.get(cat.parentId);
    };
    const getSubCategories = (parentId: string) => subsByParent.get(parentId) ?? [];
    const getCategoryDisplayLabel = (categoryId?: string) => {
      const cat = getCategory(categoryId);
      if (!cat) return '';
      const parent = cat.parentId ? catMap.get(cat.parentId) : undefined;
      return parent ? `${parent.name} › ${cat.name}` : cat.name;
    };

    return {
      totalNetWorth,
      monthMetrics,
      monthIncome: monthMetrics.income,
      monthExpense: monthMetrics.netExpense,
      monthInvestments: monthMetrics.investments,
      monthNet: monthMetrics.netCashFlow,
      spentByCategory: monthMetrics.spentByCategory,
      getCategory,
      getParentCategory,
      getSubCategories,
      getCategoryDisplayLabel,
      getAccount: (id?: string) => (id ? accMap.get(id) : undefined),
    };
  }, [state.accounts, state.categories, state.transactions]);

  const value = useMemo<MoneyContextValue>(
    () => ({
      state,
      ...derived,
      toggleHideAmounts,
      setCurrency,
      addTransaction,
      deleteTransaction,
      addAccount,
      updateAccount,
      toggleAccountInTotal,
      deleteAccount,
      addCategory,
      addSavedTag,
      upsertBudget,
      deleteBudget,
      addGoal,
      contributeGoal,
      deleteGoal,
      addUdhaar,
      toggleSettleUdhaar,
      deleteUdhaar,
      addRecurring,
      toggleRecurring,
      logRecurring,
      deleteRecurring,
      hydrateState,
    }),
    [
      state,
      derived,
      toggleHideAmounts,
      setCurrency,
      addTransaction,
      deleteTransaction,
      addAccount,
      updateAccount,
      toggleAccountInTotal,
      deleteAccount,
      addCategory,
      addSavedTag,
      upsertBudget,
      deleteBudget,
      addGoal,
      contributeGoal,
      deleteGoal,
      addUdhaar,
      toggleSettleUdhaar,
      deleteUdhaar,
      addRecurring,
      toggleRecurring,
      logRecurring,
      deleteRecurring,
      hydrateState,
    ]
  );

  return <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>;
}

export function useMoney(): MoneyContextValue {
  const ctx = useContext(MoneyContext);
  if (!ctx) {
    throw new Error('useMoney must be used inside a MoneyProvider');
  }
  return ctx;
}
