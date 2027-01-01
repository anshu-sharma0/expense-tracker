import { addDays, toDateKey } from '@/utils/format';

export type DateRangePreset =
  | 'this_month'
  | 'last_month'
  | 'last_30_days'
  | 'current_fy'
  | 'prev_fy'
  | 'all_time'
  | 'custom';

export interface DateRangeBounds {
  preset: DateRangePreset;
  label: string;
  start?: string; // YYYY-MM-DD inclusive
  end?: string;   // YYYY-MM-DD inclusive
}

/**
 * Computes Indian Financial Year bounds (1 April – 31 March).
 * Example: on 2027-01-01, current FY is FY 2026–27 (2026-04-01 to 2027-03-31).
 */
export function getIndianFinancialYearBounds(
  referenceDate: Date = new Date(),
  offsetYears: number = 0
): { label: string; start: string; end: string } {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth(); // 0 = Jan, 3 = Apr
  const fyStartYear = (month >= 3 ? year : year - 1) + offsetYears;
  const fyEndYear = fyStartYear + 1;
  const shortEnd = String(fyEndYear).slice(-2);

  return {
    label: `FY ${fyStartYear}–${shortEnd}`,
    start: `${fyStartYear}-04-01`,
    end: `${fyEndYear}-03-31`,
  };
}

export function resolveDateRangePreset(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string,
  referenceDate: Date = new Date()
): DateRangeBounds {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();

  switch (preset) {
    case 'this_month': {
      const start = toDateKey(new Date(year, month, 1));
      const end = toDateKey(new Date(year, month + 1, 0));
      return { preset, label: 'This Month', start, end };
    }
    case 'last_month': {
      const start = toDateKey(new Date(year, month - 1, 1));
      const end = toDateKey(new Date(year, month, 0));
      return { preset, label: 'Last Month', start, end };
    }
    case 'last_30_days': {
      const start = toDateKey(addDays(referenceDate, -29));
      const end = toDateKey(referenceDate);
      return { preset, label: 'Last 30 Days', start, end };
    }
    case 'current_fy': {
      const fy = getIndianFinancialYearBounds(referenceDate, 0);
      return { preset, label: fy.label, start: fy.start, end: fy.end };
    }
    case 'prev_fy': {
      const fy = getIndianFinancialYearBounds(referenceDate, -1);
      return { preset, label: fy.label, start: fy.start, end: fy.end };
    }
    case 'custom': {
      const label =
        customStart && customEnd
          ? `${customStart} → ${customEnd}`
          : customStart
            ? `From ${customStart}`
            : customEnd
              ? `Until ${customEnd}`
              : 'Custom';
      return {
        preset,
        label,
        start: customStart || undefined,
        end: customEnd || undefined,
      };
    }
    case 'all_time':
    default:
      return { preset: 'all_time', label: 'All Time' };
  }
}

export function isDateInRange(dateKey: string, bounds: DateRangeBounds): boolean {
  if (bounds.start && dateKey < bounds.start) return false;
  if (bounds.end && dateKey > bounds.end) return false;
  return true;
}
