import { Account, Category, CurrencyConfig, Transaction } from '@/types/finance';

export const CURRENCIES: Record<CurrencyConfig['code'], CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB' },
};

export const MASKED_VALUE = '•••••';

export function formatCurrency(
  amount: number,
  currency: CurrencyConfig = CURRENCIES.INR,
  options?: {
    hide?: boolean;
    signed?: boolean;
    compact?: boolean;
    decimals?: boolean;
  }
): string {
  if (options?.hide) {
    return `${currency.symbol} ${MASKED_VALUE}`;
  }

  const abs = Math.abs(amount);
  const signPrefix = options?.signed
    ? amount > 0
      ? '+'
      : amount < 0
        ? '−'
        : ''
    : amount < 0
      ? '−'
      : '';

  if (options?.compact) {
    if (currency.code === 'INR') {
      if (abs >= 10000000) {
        return `${signPrefix}${currency.symbol}${(abs / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
      }
      if (abs >= 100000) {
        return `${signPrefix}${currency.symbol}${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
      }
      if (abs >= 1000) {
        return `${signPrefix}${currency.symbol}${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
      }
    } else {
      if (abs >= 1000000) {
        return `${signPrefix}${currency.symbol}${(abs / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
      }
      if (abs >= 1000) {
        return `${signPrefix}${currency.symbol}${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
      }
    }
  }

  const hasFraction = options?.decimals ?? (!Number.isInteger(abs) && abs < 100000);
  const formatted = new Intl.NumberFormat(currency.locale, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(abs);

  return `${signPrefix}${currency.symbol}${formatted}`;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(base: Date, delta: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + delta);
  return next;
}

export function getMonthKey(date: Date | string): string {
  const d = typeof date === 'string' ? parseDateKey(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortDate(key: string): string {
  const date = parseDateKey(key);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDateHeader(key: string): string {
  const todayKey = toDateKey(new Date());
  const yesterdayKey = toDateKey(addDays(new Date(), -1));
  if (key === todayKey) return 'Today';
  if (key === yesterdayKey) return 'Yesterday';
  const date = parseDateKey(key);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function escapeCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  categories: Category[],
  accounts: Account[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const header = [
    'Date',
    'Type',
    'Title',
    'Parent Category',
    'Category',
    'Need/Want',
    'Tags',
    'Account',
    'To Account',
    'Amount',
    'Note',
  ].join(',');

  const rows = transactions.map((tx) => {
    const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
    const parentId = tx.parentCategoryId ?? cat?.parentId;
    const parent = parentId ? catMap.get(parentId) : undefined;
    return [
      tx.date,
      tx.type,
      tx.title,
      parent ? parent.name : cat && !cat.parentId ? cat.name : '',
      parent ? cat?.name ?? '' : '',
      tx.spendIntent ?? '',
      tx.tags.map((t) => `#${t}`).join(' '),
      accMap.get(tx.accountId) ?? '',
      tx.toAccountId ? accMap.get(tx.toAccountId) ?? '' : '',
      String(tx.amount),
      tx.note ?? '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [header, ...rows].join('\n');
}
