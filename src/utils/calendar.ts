import { addDays, parseDateKey, toDateKey } from '@/utils/format';

export const CALENDAR_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export interface CalendarCell {
  key: string;
  day: number | null;
  dateKey?: string;
}

/**
 * Generates leading blank cells + numbered days for a month grid (Sun–Sat).
 */
export function buildMonthCells(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const items: CalendarCell[] = [];

  for (let i = 0; i < firstDay; i++) {
    items.push({ key: `pad_${i}`, day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = toDateKey(new Date(year, monthIndex, d));
    items.push({ key: dateKey, day: d, dateKey });
  }
  return items;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  return toDateKey(addDays(parseDateKey(dateKey), deltaDays));
}

export function formatDatePillLabel(dateKey: string): string {
  const now = new Date();
  const todayKey = toDateKey(now);
  const yesterdayKey = toDateKey(addDays(now, -1));
  const date = parseDateKey(dateKey);
  const shortDayMonth = date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });

  if (dateKey === todayKey) return `Today · ${shortDayMonth}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${shortDayMonth}`;
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}
