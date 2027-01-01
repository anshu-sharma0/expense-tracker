import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { addDays, toDateKey } from '@/utils/format';

export function CashflowBarChart() {
  const { state } = useMoney();

  const bars = useMemo(() => {
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      const key = toDateKey(d);
      return {
        key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
        income: 0,
        grossExpense: 0,
        refunds: 0,
        isToday: i === 6,
      };
    });

    const map = new Map(days.map((d) => [d.key, d]));
    for (const tx of state.transactions) {
      const slot = map.get(tx.date);
      if (!slot) continue;
      // Strict accounting: exclude self-transfers and investments; refunds offset expense.
      if (tx.type === 'income') slot.income += tx.amount;
      if (tx.type === 'expense') slot.grossExpense += tx.amount;
      if (tx.type === 'refund') slot.refunds += tx.amount;
    }

    const computed = days.map((d) => ({
      ...d,
      netExpense: Math.max(0, d.grossExpense - d.refunds),
    }));

    const maxVal = Math.max(1000, ...computed.map((d) => Math.max(d.income, d.netExpense)));
    return { days: computed, maxVal };
  }, [state.transactions]);

  const MAX_BAR_HEIGHT = 76;

  return (
    <Card rounded="lg">
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>7-Day Cashflow</Text>
          <Text style={styles.subtitle}>Excludes transfers & investments</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: Colors.emerald }]} />
            <Text style={styles.legendText}>In</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: Colors.terracotta }]} />
            <Text style={styles.legendText}>Net Out</Text>
          </View>
        </View>
      </View>

      <View style={styles.chartArea}>
        {bars.days.map((day) => {
          const inH = day.income > 0 ? Math.max(6, (day.income / bars.maxVal) * MAX_BAR_HEIGHT) : 4;
          const outH = day.netExpense > 0 ? Math.max(6, (day.netExpense / bars.maxVal) * MAX_BAR_HEIGHT) : 4;
          return (
            <View key={day.key} style={styles.col}>
              <View style={styles.barPair}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: state.hideAmounts ? (day.income > 0 ? 28 : 4) : inH,
                      backgroundColor: day.income > 0 ? Colors.emerald : Colors.surfaceMuted,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: state.hideAmounts ? (day.netExpense > 0 ? 22 : 4) : outH,
                      backgroundColor: day.netExpense > 0 ? Colors.terracotta : Colors.surfaceMuted,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.dayLabel, day.isToday && styles.dayLabelToday]}>{day.label}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  title: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.slate,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    ...Typography.micro,
    color: Colors.slate,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 108,
    paddingTop: Spacing.xs,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 78,
  },
  bar: {
    width: 9,
    borderRadius: Radius.pill,
  },
  dayLabel: {
    fontSize: 12,
    color: Colors.slate,
    fontWeight: '500',
  },
  dayLabelToday: {
    color: Colors.emerald,
    fontWeight: '700',
  },
});
