import {
  MoneyStorageAdapter,
  hydrateMoneyState,
  serializeMoneyState,
} from '@/store/storageSchema';
import { MoneyState } from '@/types/finance';

const STORAGE_KEY = 'aureus_money_state_v1';

/**
 * Web / SSR storage adapter using browser localStorage (safe when window is undefined).
 * Native platforms use moneyStorage.native.ts backed by expo-sqlite/kv-store.
 */
export const moneyStorage: MoneyStorageAdapter = {
  async load(): Promise<MoneyState | null> {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return hydrateMoneyState(raw);
    } catch {
      return null;
    }
  },
  async save(snapshot: MoneyState): Promise<void> {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeMoneyState(snapshot));
    } catch {
      // Ignore quota / private mode failures cleanly
    }
  },
  async clear(): Promise<void> {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear failures cleanly
    }
  },
};
