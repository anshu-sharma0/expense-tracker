import { MoneyState } from '@/types/finance';

export const MONEY_SCHEMA_VERSION = 1;

/**
 * Storage-ready contract so AsyncStorage, SQLite, or Cloud sync (e.g. Supabase/Firebase)
 * can be plugged in later without changing state management or UI components.
 */
export interface MoneyStorageAdapter {
  load: () => Promise<MoneyState | null>;
  save: (snapshot: MoneyState) => Promise<void>;
  clear: () => Promise<void>;
}

export interface SerializedEnvelope {
  schemaVersion: number;
  exportedAt: string;
  data: MoneyState;
}

export function serializeMoneyState(state: MoneyState): string {
  const envelope: SerializedEnvelope = {
    schemaVersion: MONEY_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      schemaVersion: MONEY_SCHEMA_VERSION,
    },
  };
  return JSON.stringify(envelope, null, 2);
}

export function hydrateMoneyState(raw: string): MoneyState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SerializedEnvelope>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
    if (parsed.schemaVersion !== MONEY_SCHEMA_VERSION) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
