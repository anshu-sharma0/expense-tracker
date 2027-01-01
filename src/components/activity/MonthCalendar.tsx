import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types/finance';
import { formatMonthLabel, toDateKey } from '@/utils/format';

interface MonthCalendarProps {
  year: number;
  monthIndex: number; // 0..11
  selectedDate: string | null;
  transactions: Transaction[];
  onSelectDate: (dateKey: string | null) => void;
  onChangeMonth: (delta: number) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function MonthCalendar({
  year,
  monthIndex,
  selectedDate,
  transactions,
  onSelectDate,
  onChangeMonth,
}: MonthCalendarProps) {
  const todayKey = toDateKey(new Date());

  const dayMarkers = useMemo(() => {
    const markers: Record<string, { income: boolean; expense: boolean; investment: boolean }> = {};
    for (const tx of transactions) {
      if (!markers[tx.date]) {
        markers[tx.date] = { income: false, expense: false, investment: false };
      }
      if (tx.type === 'income' || tx.type === 'refund') markers[tx.date].income = true;
      if (tx.type === 'expense') markers[tx.date].expense = true;
      if (tx.type === 'investment') markers[tx.date].investment = true;
    }
    return markers;
  }, [transactions]);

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
          {selectedDate ? (
            <Pressable onPress={() => onSelectDate(null)} hitSlop={8}>
              <Text style={styles.clearText}>Show all days</Text>
            </Pressable>
          ) : null}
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
          const marker = dayMarkers[cell.dateKey];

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
                <Text
                  style={[
                    styles.dayText,
                    isToday && !isSelected && styles.todayText,
                    isSelected && styles.selectedText,
                  ]}>
                  {cell.day}
                </Text>
                <View style={styles.dotsRow}>
                  {marker?.income ? (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: isSelected ? '#B9F0DE' : Colors.emerald },
                      ]}
                    />
                  ) : null}
                  {marker?.expense ? (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: isSelected ? '#FFD3CB' : Colors.terracotta },
                      ]}
                    />
                  ) : null}
                  {marker?.investment ? (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: isSelected ? '#F7E2B2' : Colors.gold },
                      ]}
                    />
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
    paddingHorizontal: Spacing.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  monthTitleWrap: {
    alignItems: 'center',
    gap: 2,
  },
  monthTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  clearText: {
    ...Typography.micro,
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
    alignItems: 'center',
    marginVertical: 2,
  },
  weekday: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  dayCell: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCell: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
  },
  selectedCell: {
    backgroundColor: Colors.emerald,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '500',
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
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 5,
    marginTop: 2,
    alignItems: 'center',
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
