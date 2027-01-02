import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { Card } from '@/components/ui/Card';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { computeMonthlyCashflowSeries } from '@/utils/dashboardMetrics';
import { addDays, toDateKey } from '@/utils/format';
import { triggerLightTap } from '@/utils/haptics';

interface CashflowBarChartProps {
  allowRangeToggle?: boolean;
  initialRange?: '7d' | '6m';
}

export function CashflowBarChart({
  allowRangeToggle = false,
  initialRange = '7d',
}: CashflowBarChartProps) {
  const { state } = useMoney();
  const [range, setRange] = useState<'7d' | '6m'>(initialRange);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const series = useMemo(() => {
    if (range === '6m') {
      const monthly = computeMonthlyCashflowSeries(state.transactions, 6);
      const maxVal = Math.max(1000, ...monthly.map((m) => Math.max(m.income, m.netExpense)));
      return {
        items: monthly.map((m) => ({
          key: m.key,
          label: m.label,
          fullLabel: m.label,
          income: m.income,
          netExpense: m.netExpense,
          isCurrent: m.isCurrent,
        })),
        maxVal,
      };
    }

    const today = new Date();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      const key = toDateKey(d);
      return {
        key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
        fullLabel: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }),
        income: 0,
        grossExpense: 0,
        refunds: 0,
        isCurrent: i === 6,
      };
    });

    const map = new Map(days.map((d) => [d.key, d]));
    for (const tx of state.transactions) {
      const slot = map.get(tx.date);
      if (!slot) continue;
      if (tx.type === 'income') slot.income += tx.amount;
      if (tx.type === 'expense') slot.grossExpense += tx.amount;
      if (tx.type === 'refund') slot.refunds += tx.amount;
    }

    const computed = days.map((d) => ({
      key: d.key,
      label: d.label,
      fullLabel: d.fullLabel,
      income: d.income,
      netExpense: Math.max(0, d.grossExpense - d.refunds),
      isCurrent: d.isCurrent,
    }));

    const maxVal = Math.max(1000, ...computed.map((d) => Math.max(d.income, d.netExpense)));
    return { items: computed, maxVal };
  }, [state.transactions, range]);

  const totals = useMemo(() => {
    let income = 0;
    let netExpense = 0;
    for (const item of series.items) {
      income += item.income;
      netExpense += item.netExpense;
    }
    return { income, netExpense, net: income - netExpense };
  }, [series.items]);

  const activePoint = useMemo(
    () => series.items.find((p) => p.key === selectedKey) ?? null,
    [series.items, selectedKey]
  );

  const MAX_BAR_HEIGHT = 76;

  return (
    <Card rounded="lg" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.flexOne}>
          <Text style={styles.title}>
            {range === '7d' ? '7-Day Cashflow' : '6-Month Cashflow'}
          </Text>
          <Text style={styles.subtitle}>Tap a bar to inspect totals</Text>
        </View>

        {allowRangeToggle ? (
          <View style={styles.rangeTrack}>
            <Pressable
              onPress={() => {
                triggerLightTap();
                setRange('7d');
                setSelectedKey(null);
              }}
              style={[styles.rangeBtn, range === '7d' && styles.rangeBtnActive]}>
              <Text style={[styles.rangeText, range === '7d' && styles.rangeTextActive]}>7D</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerLightTap();
                setRange('6m');
                setSelectedKey(null);
              }}
              style={[styles.rangeBtn, range === '6m' && styles.rangeBtnActive]}>
              <Text style={[styles.rangeText, range === '6m' && styles.rangeTextActive]}>6M</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.emerald }]} />
              <Text style={styles.legendText}>In</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: Colors.terracotta }]} />
              <Text style={styles.legendText}>Out</Text>
            </View>
          </View>
        )}
      </View>

      {/* Summary Totals OR Tapped Bar Tooltip */}
      <View style={styles.totalsRow}>
        {activePoint ? (
          <>
            <Text style={styles.tooltipLabel} numberOfLines={1}>
              {activePoint.fullLabel}
            </Text>
            <View style={styles.tooltipVals}>
              <Text style={[styles.tooltipNum, { color: Colors.emerald }]}>
                +<AmountText value={activePoint.income} compact />
              </Text>
              <Text style={styles.tooltipDot}>·</Text>
              <Text style={[styles.tooltipNum, { color: Colors.terracotta }]}>
                −<AmountText value={activePoint.netExpense} compact />
              </Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.sumCell}>
              <Text style={styles.sumLabel}>In</Text>
              <AmountText value={totals.income} compact style={[styles.sumVal, { color: Colors.emerald }]} />
            </View>
            <View style={styles.sumCell}>
              <Text style={styles.sumLabel}>Out</Text>
              <AmountText value={totals.netExpense} compact style={[styles.sumVal, { color: Colors.terracotta }]} />
            </View>
            <View style={styles.sumCell}>
              <Text style={styles.sumLabel}>Net</Text>
              <AmountText
                value={totals.net}
                compact
                signed
                style={[styles.sumVal, { color: totals.net >= 0 ? Colors.emerald : Colors.terracotta }]}
              />
            </View>
          </>
        )}
      </View>

      {/* Bar Columns */}
      <View style={styles.chartArea}>
        {series.items.map((pt) => {
          const isSelected = selectedKey === pt.key;
          const inH = pt.income > 0 ? Math.max(6, (pt.income / series.maxVal) * MAX_BAR_HEIGHT) : 4;
          const outH = pt.netExpense > 0 ? Math.max(6, (pt.netExpense / series.maxVal) * MAX_BAR_HEIGHT) : 4;
          return (
            <Pressable
              key={pt.key}
              onPress={() => {
                triggerLightTap();
                setSelectedKey((prev) => (prev === pt.key ? null : pt.key));
              }}
              style={[styles.col, isSelected && styles.colSelected]}>
              <View style={styles.barPair}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: state.hideAmounts ? (pt.income > 0 ? 28 : 4) : inH,
                      backgroundColor: pt.income > 0 ? Colors.emerald : Colors.surfaceMuted,
                      opacity: selectedKey && !isSelected ? 0.35 : 1,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: state.hideAmounts ? (pt.netExpense > 0 ? 22 : 4) : outH,
                      backgroundColor: pt.netExpense > 0 ? Colors.terracotta : Colors.surfaceMuted,
                      opacity: selectedKey && !isSelected ? 0.35 : 1,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  (pt.isCurrent || isSelected) && styles.dayLabelActive,
                ]}>
                {pt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  flexOne: {
    flex: 1,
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
  rangeTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rangeBtn: {
    paddingHorizontal: 10,
    minHeight: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBtnActive: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rangeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate,
  },
  rangeTextActive: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    minHeight: 42,
  },
  sumCell: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  sumLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  sumVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tooltipLabel: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  tooltipVals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tooltipNum: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tooltipDot: {
    color: Colors.slateLight,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 112,
    paddingTop: Spacing.xs,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  colSelected: {
    backgroundColor: Colors.emeraldLight,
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
    fontSize: 11.5,
    color: Colors.slate,
    fontWeight: '500',
  },
  dayLabelActive: {
    color: Colors.emerald,
    fontWeight: '700',
  },
});
