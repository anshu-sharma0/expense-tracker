import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types/finance';
import { formatCurrency, formatMonthLabel, toDateKey } from '@/utils/format';

interface MonthCalendarProps {
  year: number;
  monthIndex: number; // 0..11
  selectedDate: string | null;
  transactions: Transaction[];
  onSelectDate: (dateKey: string | null) => void;
  onChangeMonth: (delta: number) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function formatTinyTotal(amount: number, symbol: string, isINR: boolean): string {
  if (amount <= 0) return '';
  if (isINR) {
    if (amount >= 10000000) return `${(amount / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
    if (amount >= 100000) return `${(amount / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (amount >= 1000) return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  } else {
    if (amount >= 1000000) return `${(amount / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (amount >= 1000) return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${Math.round(amount)}`;
}

export function MonthCalendar({
  year,
  monthIndex,
  selectedDate,
  transactions,
  onSelectDate,
  onChangeMonth,
}: MonthCalendarProps) {
  const { state } = useMoney();
  const todayKey = toDateKey(new Date());
  const isINR = state.currency.code === 'INR';

  const dayTotals = useMemo(() => {
    const map: Record<string, { income: number; expense: number; refund: number; investment: number }> = {};
    for (const tx of transactions) {
      if (!map[tx.date]) {
        map[tx.date] = { income: 0, expense: 0, refund: 0, investment: 0 };
      }
      if (tx.type === 'income') map[tx.date].income += tx.amount;
      if (tx.type === 'expense') map[tx.date].expense += tx.amount;
      if (tx.type === 'refund') map[tx.date].refund += tx.amount;
      if (tx.type === 'investment') map[tx.date].investment += tx.amount;
    }
    return map;
  }, [transactions]);

  const monthSummary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const d of Object.values(dayTotals)) {
      totalIn += d.income;
      totalOut += Math.max(0, d.expense - d.refund);
    }
    return { totalIn, totalOut };
  }, [dayTotals]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const items: Array<{ key: string; day: number | null; dateKey?: string }> = [];

    for (let i = 0; i < firstDay; i++) {
      items.push({ key: `pad_${i}`, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = toDateKey(new Date(year, monthIndex, d));
      items.push({ key: dateKey, day: d, dateKey });
    }
    return items;
  }, [year, monthIndex]);

  return (
    <Card rounded="lg" style={styles.card}>
      <View style={styles.monthHeader}>
        <Pressable
          onPress={() => onChangeMonth(-1)}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={8}
          style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.7 }]}>
          <AppIcon name="chevronLeft" size={18} color={Colors.charcoal} />
        </Pressable>

        <View style={styles.monthTitleWrap}>
          <Text style={styles.monthTitle}>{formatMonthLabel(year, monthIndex)}</Text>
          <View style={styles.monthMiniTotals}>
            <Text style={[styles.miniSum, { color: Colors.emerald }]}>
              +{formatCurrency(monthSummary.totalIn, state.currency, { hide: state.hideAmounts, compact: true })}
            </Text>
            <Text style={styles.miniDot}>·</Text>
            <Text style={[styles.miniSum, { color: Colors.terracotta }]}>
              −{formatCurrency(monthSummary.totalOut, state.currency, { hide: state.hideAmounts, compact: true })}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => onChangeMonth(1)}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={8}
          style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.7 }]}>
          <AppIcon name="chevronRight" size={18} color={Colors.charcoal} />
        </Pressable>
      </View>

      {selectedDate ? (
        <Pressable onPress={() => onSelectDate(null)} style={styles.clearDayPill} hitSlop={6}>
          <Text style={styles.clearText}>Showing {selectedDate} · Tap to show entire month</Text>
        </Pressable>
      ) : null}

      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((w, idx) => (
          <View key={idx} style={styles.cellWrap}>
            <Text style={styles.weekday}>{w}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => {
          if (!cell.day || !cell.dateKey) {
            return <View key={cell.key} style={styles.cellWrap} />;
          }
          const isSelected = selectedDate === cell.dateKey;
          const isToday = todayKey === cell.dateKey;
          const totals = dayTotals[cell.dateKey];
          const netOut = totals ? Math.max(0, totals.expense - totals.refund) : 0;
          const inAmount = totals ? totals.income : 0;
          const hasInvest = (totals?.investment ?? 0) > 0;

          return (
            <View key={cell.key} style={styles.cellWrap}>
              <Pressable
                onPress={() => onSelectDate(isSelected ? null : cell.dateKey!)}
                accessibilityRole="button"
                accessibilityLabel={`Day ${cell.day}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.dayCell,
                  isToday && !isSelected && styles.todayCell,
                  isSelected && styles.selectedCell,
                  pressed && { opacity: 0.75 },
                ]}>
                <View style={styles.dayTopRow}>
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}>
                    {cell.day}
                  </Text>
                  {hasInvest ? (
                    <View
                      style={[
                        styles.investDot,
                        { backgroundColor: isSelected ? '#F7E2B2' : Colors.gold },
                      ]}
                    />
                  ) : null}
                </View>

                <View style={styles.totalsCol}>
                  {inAmount > 0 ? (
                    state.hideAmounts ? (
                      <View
                        style={[
                          styles.maskDot,
                          { backgroundColor: isSelected ? '#B9F0DE' : Colors.emerald },
                        ]}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.tinyAmt,
                          { color: isSelected ? '#B9F0DE' : Colors.emerald },
                        ]}
                        numberOfLines={1}>
                        +{formatTinyTotal(inAmount, state.currency.symbol, isINR)}
                      </Text>
                    )
                  ) : null}

                  {netOut > 0 ? (
                    state.hideAmounts ? (
                      <View
                        style={[
                          styles.maskDot,
                          { backgroundColor: isSelected ? '#FFD3CB' : Colors.terracotta },
                        ]}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.tinyAmt,
                          { color: isSelected ? '#FFD3CB' : Colors.terracotta },
                        ]}
                        numberOfLines={1}>
                        −{formatTinyTotal(netOut, state.currency.symbol, isINR)}
                      </Text>
                    )
                  ) : null}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: Spacing.md,
    paddingHorizontal: 6,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  monthTitleWrap: {
    alignItems: 'center',
    gap: 2,
  },
  monthTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  monthMiniTotals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniSum: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  miniDot: {
    color: Colors.slateLight,
    fontSize: 11,
  },
  clearDayPill: {
    alignSelf: 'center',
    backgroundColor: Colors.emeraldLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    marginBottom: Spacing.xs,
  },
  clearText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.emerald,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cellWrap: {
    width: '14.2857%',
    paddingHorizontal: 1.5,
    marginVertical: 2,
    alignItems: 'center',
  },
  weekday: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  dayCell: {
    width: '100%',
    minHeight: 54,
    borderRadius: 11,
    alignItems: 'center',
    paddingTop: 5,
    paddingBottom: 3,
    paddingHorizontal: 1,
    backgroundColor: '#FCFBF9',
    borderWidth: 1,
    borderColor: '#F3F0EA',
  },
  todayCell: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C5DDD6',
  },
  selectedCell: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  dayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  todayText: {
    color: Colors.emerald,
    fontWeight: '700',
  },
  selectedText: {
    color: Colors.white,
    fontWeight: '700',
  },
  investDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  totalsCol: {
    marginTop: 2,
    alignItems: 'center',
    gap: 1,
    minHeight: 22,
    justifyContent: 'center',
  },
  tinyAmt: {
    fontSize: 8.5,
    lineHeight: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  maskDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
});
