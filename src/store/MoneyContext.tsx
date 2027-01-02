import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { DEFAULT_CATEGORIES, createEmptyState } from '@/data/seed';
import { moneyStorage } from '@/store/moneyStorage';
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
  UndoToastState,
} from '@/types/finance';
import {
  applyTransactionToAccounts,
  computePeriodMetrics,
  computeTotalNetWorth,
  normalizeTag,
  normalizeTags,
  resolveCategoryHierarchy,
} from '@/utils/accounting';
import {
  BudgetAlertLevel,
  BudgetCycleBounds,
  filterTransactionsInCycle,
  getBudgetCycleBounds,
} from '@/utils/budgetCycle';
import { CURRENCIES, formatCurrency, generateId, toDateKey } from '@/utils/format';

export type NewTransactionInput = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'tags'> & {
  tags?: string[];
};

type NewAccountInput = Omit<Account, 'id' | 'updatedAt'>;
type UpdateAccountInput = Partial<Omit<Account, 'id' | 'updatedAt'>>;

type Action =
  | { type: 'TOGGLE_HIDE_AMOUNTS' }
  | { type: 'SET_CURRENCY'; code: CurrencyConfig['code'] }
  | { type: 'ADD_TRANSACTIONS_BATCH'; items: Transaction[] }
  | { type: 'REMOVE_TRANSACTIONS_BY_IDS'; ids: string[] }
  | { type: 'RESTORE_TRANSACTIONS'; items: Transaction[] }
  | { type: 'DELETE_TRANSACTION'; id: string }
  | { type: 'ADD_ACCOUNT'; account: NewAccountInput }
  | { type: 'UPDATE_ACCOUNT'; id: string; patch: UpdateAccountInput }
  | { type: 'TOGGLE_ACCOUNT_IN_TOTAL'; id: string }
  | { type: 'DELETE_ACCOUNT'; id: string }
  | { type: 'ADD_CATEGORY'; category: Omit<Category, 'id'> }
  | { type: 'RESTORE_DEFAULT_CATEGORIES' }
  | { type: 'ADD_SAVED_TAG'; tag: string }
  | { type: 'SET_MONTH_START_DAY'; day: number }
  | { type: 'SET_OVERALL_BUDGET'; limit: number }
  | { type: 'ACKNOWLEDGE_BUDGET_ALERT'; alertKey: string; level: Exclude<BudgetAlertLevel, 'none'> }
  | { type: 'UPSERT_BUDGET'; categoryId: string; limit: number }
  | { type: 'DELETE_BUDGET'; id: string }
  | { type: 'ADD_GOAL'; goal: Omit<SavingsGoal, 'id'> }
  | { type: 'UPDATE_GOAL'; id: string; patch: Partial<Omit<SavingsGoal, 'id'>> }
  | { type: 'CONTRIBUTE_GOAL'; id: string; amount: number }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_UDHAAR'; entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled' | 'repayments'> }
  | { type: 'RECORD_UDHAAR_REPAYMENT'; id: string; amount: number; note?: string }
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

    case 'ADD_TRANSACTIONS_BATCH': {
      let nextAccounts = state.accounts;
      const incomingTags: string[] = [];
      for (const tx of action.items) {
        nextAccounts = applyTransactionToAccounts(nextAccounts, tx, 1, nowIso);
        incomingTags.push(...tx.tags);
      }
      return {
        ...state,
        updatedAt: nowIso,
        savedTags: normalizeTags([...state.savedTags, ...incomingTags]),
        accounts: nextAccounts,
        transactions: sortTransactions([...action.items, ...state.transactions]),
      };
    }

    case 'REMOVE_TRANSACTIONS_BY_IDS': {
      const idSet = new Set(action.ids);
      const removed = state.transactions.filter((t) => idSet.has(t.id));
      if (removed.length === 0) return state;
      let nextAccounts = state.accounts;
      for (const tx of removed) {
        nextAccounts = applyTransactionToAccounts(nextAccounts, tx, -1, nowIso);
      }
      return {
        ...state,
        updatedAt: nowIso,
        accounts: nextAccounts,
        transactions: state.transactions.filter((t) => !idSet.has(t.id)),
      };
    }

    case 'RESTORE_TRANSACTIONS': {
      if (action.items.length === 0) return state;
      const existingIds = new Set(state.transactions.map((t) => t.id));
      const toRestore = action.items.filter((t) => !existingIds.has(t.id));
      if (toRestore.length === 0) return state;
      let nextAccounts = state.accounts;
      for (const tx of toRestore) {
        nextAccounts = applyTransactionToAccounts(nextAccounts, tx, 1, nowIso);
      }
      return {
        ...state,
        updatedAt: nowIso,
        accounts: nextAccounts,
        transactions: sortTransactions([...toRestore, ...state.transactions]),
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

    case 'RESTORE_DEFAULT_CATEGORIES': {
      const existingIds = new Set(state.categories.map((c) => c.id));
      const missing = DEFAULT_CATEGORIES.filter((c) => !existingIds.has(c.id));
      if (missing.length === 0) return state;
      return {
        ...state,
        updatedAt: nowIso,
        categoriesSeeded: true,
        categories: [...state.categories, ...missing],
      };
    }

    case 'ADD_SAVED_TAG': {
      const clean = normalizeTag(action.tag);
      if (!clean) return state;
      return {
        ...state,
        updatedAt: nowIso,
        savedTags: normalizeTags([...state.savedTags, clean]),
      };
    }

    case 'SET_MONTH_START_DAY':
      return {
        ...state,
        updatedAt: nowIso,
        monthStartDay: Math.max(1, Math.min(28, Math.round(action.day))),
      };

    case 'SET_OVERALL_BUDGET':
      return {
        ...state,
        updatedAt: nowIso,
        overallMonthlyBudget: Math.max(0, Math.round(action.limit)),
      };

    case 'ACKNOWLEDGE_BUDGET_ALERT':
      return {
        ...state,
        updatedAt: nowIso,
        acknowledgedBudgetAlerts: {
          ...state.acknowledgedBudgetAlerts,
          [action.alertKey]: action.level,
        },
      };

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

    case 'UPDATE_GOAL':
      return {
        ...state,
        updatedAt: nowIso,
        goals: state.goals.map((g) => (g.id === action.id ? { ...g, ...action.patch } : g)),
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
        repayments: [],
        settled: false,
        createdAt: toDateKey(new Date()),
      };
      return { ...state, updatedAt: nowIso, udhaar: [entry, ...state.udhaar] };
    }

    case 'RECORD_UDHAAR_REPAYMENT': {
      // Strictly isolated from accounts, transactions, monthly expenses & budgets!
      return {
        ...state,
        updatedAt: nowIso,
        udhaar: state.udhaar.map((u) => {
          if (u.id !== action.id) return u;
          const cleanAmt = Math.max(0, Math.round(action.amount * 100) / 100);
          if (cleanAmt <= 0) return u;
          const nextRepayments = [
            ...u.repayments,
            {
              id: generateId('rep'),
              amount: cleanAmt,
              date: toDateKey(new Date()),
              note: action.note,
            },
          ];
          const totalPaid = nextRepayments.reduce((s, r) => s + r.amount, 0);
          return {
            ...u,
            repayments: nextRepayments,
            settled: totalPaid >= u.amount - 0.01,
          };
        }),
      };
    }

    case 'TOGGLE_SETTLE_UDHAAR':
      return {
        ...state,
        updatedAt: nowIso,
        udhaar: state.udhaar.map((u) =>
          u.id === action.id ? { ...u, settled: !u.settled } : u
        ),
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
  toast: UndoToastState | null;
  totalNetWorth: number;
  budgetCycle: BudgetCycleBounds;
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
  setMonthStartDay: (day: number) => void;
  setOverallMonthlyBudget: (limit: number) => void;
  acknowledgeBudgetAlert: (alertKey: string, level: Exclude<BudgetAlertLevel, 'none'>) => void;
  addTransaction: (tx: NewTransactionInput, options?: { showToast?: boolean }) => string;
  addTransactionsBatch: (txs: NewTransactionInput[], toastMessage?: string) => string[];
  deleteTransaction: (id: string, options?: { showToast?: boolean }) => void;
  dismissToast: () => void;
  undoLastToast: () => void;
  addAccount: (account: NewAccountInput) => void;
  updateAccount: (id: string, patch: UpdateAccountInput) => void;
  toggleAccountInTotal: (id: string) => void;
  deleteAccount: (id: string) => void;
  addCategory: (category: Omit<Category, 'id'>) => void;
  restoreDefaultCategories: () => void;
  addSavedTag: (tag: string) => void;
  upsertBudget: (categoryId: string, limit: number) => void;
  deleteBudget: (id: string) => void;
  addGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  updateGoal: (id: string, patch: Partial<Omit<SavingsGoal, 'id'>>) => void;
  contributeGoal: (id: string, amount: number) => void;
  deleteGoal: (id: string) => void;
  addUdhaar: (entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled' | 'repayments'>) => void;
  recordUdhaarRepayment: (id: string, amount: number, note?: string) => void;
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
  const [state, dispatch] = useReducer(reducer, undefined, createEmptyState);
  const [isHydrated, setIsHydrated] = useState(false);
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    moneyStorage
      .load()
      .then((snapshot) => {
        if (!active || !snapshot) return;
        const needsDefaultCats =
          !snapshot.categoriesSeeded && snapshot.categories.length === 0;
        const nextSnapshot: MoneyState = needsDefaultCats
          ? {
              ...snapshot,
              categories: DEFAULT_CATEGORIES,
              categoriesSeeded: true,
            }
          : snapshot;
        dispatch({ type: 'HYDRATE_STATE', snapshot: nextSnapshot });
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void moneyStorage.save(state);
    }, 180);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, isHydrated]);

  const dismissToast = useCallback(() => setToast(null), []);

  const toggleHideAmounts = useCallback(() => dispatch({ type: 'TOGGLE_HIDE_AMOUNTS' }), []);
  const setCurrency = useCallback(
    (code: CurrencyConfig['code']) => dispatch({ type: 'SET_CURRENCY', code }),
    []
  );

  const materializeTransactions = useCallback(
    (inputs: NewTransactionInput[]): Transaction[] => {
      const nowIso = new Date().toISOString();
      return inputs.map((input) => {
        const { parentCategoryId } = resolveCategoryHierarchy(input.categoryId, state.categories);
        return {
          ...input,
          id: generateId('tx'),
          amount: Math.abs(input.amount),
          parentCategoryId: input.parentCategoryId ?? parentCategoryId,
          tags: normalizeTags(input.tags ?? []),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      });
    },
    [state.categories]
  );

  const addTransactionsBatch = useCallback(
    (txs: NewTransactionInput[], toastMessage?: string): string[] => {
      const items = materializeTransactions(txs);
      dispatch({ type: 'ADD_TRANSACTIONS_BATCH', items });
      const total = items.reduce((s, item) => s + item.amount, 0);
      const formattedTotal = formatCurrency(total, state.currency, { hide: state.hideAmounts });
      setToast({
        id: generateId('toast'),
        message:
          toastMessage ??
          (items.length > 1
            ? `Saved split of ${formattedTotal} (${items.length} categories)`
            : `Saved ${items[0]?.title ?? 'entry'} · ${formattedTotal}`),
        undoLabel: 'Undo',
        undoKind: 'removeAdded',
        transactionIds: items.map((i) => i.id),
      });
      return items.map((i) => i.id);
    },
    [materializeTransactions, state.currency, state.hideAmounts]
  );

  const addTransaction = useCallback(
    (tx: NewTransactionInput, options?: { showToast?: boolean }): string => {
      const [item] = materializeTransactions([tx]);
      dispatch({ type: 'ADD_TRANSACTIONS_BATCH', items: [item] });
      if (options?.showToast !== false) {
        const formatted = formatCurrency(item.amount, state.currency, { hide: state.hideAmounts });
        setToast({
          id: generateId('toast'),
          message: `Saved ${item.title} · ${formatted}`,
          undoLabel: 'Undo',
          undoKind: 'removeAdded',
          transactionIds: [item.id],
        });
      }
      return item.id;
    },
    [materializeTransactions, state.currency, state.hideAmounts]
  );

  const deleteTransaction = useCallback(
    (id: string, options?: { showToast?: boolean }) => {
      const snapshot = state.transactions.find((t) => t.id === id);
      dispatch({ type: 'DELETE_TRANSACTION', id });
      if (snapshot && options?.showToast !== false) {
        setToast({
          id: generateId('toast'),
          message: `Deleted ${snapshot.title}`,
          undoLabel: 'Undo',
          undoKind: 'restoreDeleted',
          deletedSnapshots: [snapshot],
        });
      }
    },
    [state.transactions]
  );

  const undoLastToast = useCallback(() => {
    if (!toast) return;
    if (toast.undoKind === 'removeAdded' && toast.transactionIds?.length) {
      dispatch({ type: 'REMOVE_TRANSACTIONS_BY_IDS', ids: toast.transactionIds });
    } else if (toast.undoKind === 'restoreDeleted' && toast.deletedSnapshots?.length) {
      dispatch({ type: 'RESTORE_TRANSACTIONS', items: toast.deletedSnapshots });
    }
    setToast(null);
  }, [toast]);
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
  const restoreDefaultCategories = useCallback(
    () => dispatch({ type: 'RESTORE_DEFAULT_CATEGORIES' }),
    []
  );
  const addSavedTag = useCallback((tag: string) => dispatch({ type: 'ADD_SAVED_TAG', tag }), []);
  const setMonthStartDay = useCallback(
    (day: number) => dispatch({ type: 'SET_MONTH_START_DAY', day }),
    []
  );
  const setOverallMonthlyBudget = useCallback(
    (limit: number) => dispatch({ type: 'SET_OVERALL_BUDGET', limit }),
    []
  );
  const acknowledgeBudgetAlert = useCallback(
    (alertKey: string, level: Exclude<BudgetAlertLevel, 'none'>) =>
      dispatch({ type: 'ACKNOWLEDGE_BUDGET_ALERT', alertKey, level }),
    []
  );
  const upsertBudget = useCallback(
    (categoryId: string, limit: number) => dispatch({ type: 'UPSERT_BUDGET', categoryId, limit }),
    []
  );
  const deleteBudget = useCallback((id: string) => dispatch({ type: 'DELETE_BUDGET', id }), []);
  const addGoal = useCallback((goal: Omit<SavingsGoal, 'id'>) => dispatch({ type: 'ADD_GOAL', goal }), []);
  const updateGoal = useCallback(
    (id: string, patch: Partial<Omit<SavingsGoal, 'id'>>) =>
      dispatch({ type: 'UPDATE_GOAL', id, patch }),
    []
  );
  const contributeGoal = useCallback(
    (id: string, amount: number) => dispatch({ type: 'CONTRIBUTE_GOAL', id, amount }),
    []
  );
  const deleteGoal = useCallback((id: string) => dispatch({ type: 'DELETE_GOAL', id }), []);
  const addUdhaar = useCallback(
    (entry: Omit<UdhaarEntry, 'id' | 'createdAt' | 'settled' | 'repayments'>) =>
      dispatch({ type: 'ADD_UDHAAR', entry }),
    []
  );
  const recordUdhaarRepayment = useCallback(
    (id: string, amount: number, note?: string) =>
      dispatch({ type: 'RECORD_UDHAAR_REPAYMENT', id, amount, note }),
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
    const budgetCycle = getBudgetCycleBounds(new Date(), state.monthStartDay);
    const cycleTransactions = filterTransactionsInCycle(state.transactions, budgetCycle);
    const monthMetrics = computePeriodMetrics(cycleTransactions, state.categories);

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
      budgetCycle,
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
  }, [state.accounts, state.categories, state.transactions, state.monthStartDay]);

  const value = useMemo<MoneyContextValue>(
    () => ({
      state,
      toast,
      ...derived,
      toggleHideAmounts,
      setCurrency,
      setMonthStartDay,
      setOverallMonthlyBudget,
      acknowledgeBudgetAlert,
      addTransaction,
      addTransactionsBatch,
      deleteTransaction,
      dismissToast,
      undoLastToast,
      addAccount,
      updateAccount,
      toggleAccountInTotal,
      deleteAccount,
      addCategory,
      restoreDefaultCategories,
      addSavedTag,
      upsertBudget,
      deleteBudget,
      addGoal,
      updateGoal,
      contributeGoal,
      deleteGoal,
      addUdhaar,
      recordUdhaarRepayment,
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
      toast,
      derived,
      toggleHideAmounts,
      setCurrency,
      setMonthStartDay,
      setOverallMonthlyBudget,
      acknowledgeBudgetAlert,
      addTransaction,
      addTransactionsBatch,
      deleteTransaction,
      dismissToast,
      undoLastToast,
      addAccount,
      updateAccount,
      toggleAccountInTotal,
      deleteAccount,
      addCategory,
      restoreDefaultCategories,
      addSavedTag,
      upsertBudget,
      deleteBudget,
      addGoal,
      updateGoal,
      contributeGoal,
      deleteGoal,
      addUdhaar,
      recordUdhaarRepayment,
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
