import Storage from 'expo-sqlite/kv-store';

import {
  MoneyStorageAdapter,
  hydrateMoneyState,
  serializeMoneyState,
} from '@/store/storageSchema';
import { MoneyState } from '@/types/finance';

const STORAGE_KEY = 'aureus_money_state_v1';

/**
 * Native persistence adapter backed by expo-sqlite/kv-store (works in Expo Go & APK builds).
 */
export const moneyStorage: MoneyStorageAdapter = {
  async load(): Promise<MoneyState | null> {
    try {
      const raw = await Storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return hydrateMoneyState(raw);
    } catch {
      return null;
    }
  },
  async save(snapshot: MoneyState): Promise<void> {
    try {
      await Storage.setItem(STORAGE_KEY, serializeMoneyState(snapshot));
    } catch {
      // Ignore transient write errors cleanly
    }
  },
  async clear(): Promise<void> {
    try {
      await Storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear errors cleanly
    }
  },
};
