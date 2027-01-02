import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { useMoney } from '@/store/MoneyContext';
import { CardShadow, Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { MonthComparison } from '@/utils/dashboardMetrics';
import { formatCurrency } from '@/utils/format';

interface BalanceHeroCardProps {
  netWorth: number;
  monthIncome: number;
  monthExpense: number;
  comparison: MonthComparison;
  onPressAccounts: () => void;
}

export function BalanceHeroCard({
  netWorth,
  monthIncome,
  monthExpense,
  comparison,
  onPressAccounts,
}: BalanceHeroCardProps) {
  const { state } = useMoney();
  const totalSavings = monthIncome - monthExpense;
  const savingsRate =
    monthIncome > 0 ? Math.round((totalSavings / monthIncome) * 1000) / 10 : 0;

  const isLess = comparison.trend === 'less';
  const isMore = comparison.trend === 'more';
  const absDelta = Math.abs(comparison.delta);

  const comparisonText = (() => {
    if (comparison.trend === 'no_baseline') {
      return `First tracked month (${comparison.rangeLabel})`;
    }
    if (comparison.trend === 'same') {
      return comparison.currentSpent === 0
        ? 'No spending logged yet this month'
        : `Matching last month's spend (${comparison.rangeLabel})`;
    }
    const amtStr = formatCurrency(absDelta, state.currency, {
      hide: state.hideAmounts,
    });
    const arrow = isLess ? '↓' : '↑';
    const pct = comparison.percentChange !== null ? ` (${arrow}${comparison.percentChange}%)` : '';
    return isLess
      ? `${amtStr} less spent than last month${pct}`
      : `${amtStr} more spent than last month${pct}`;
  })();
  const showCompareSub = comparison.previousSpent > 0;

  return (
    <View style={styles.card}>
      {/* Layered Soft Ivory -> Emerald gradient accent washes (pure RN, cross-platform) */}
      <View style={styles.emeraldWashTopRight} pointerEvents="none" />
      <View style={styles.emeraldWashMid} pointerEvents="none" />
      <View style={styles.goldAccentRing} pointerEvents="none" />
      <View style={styles.emeraldAccentStrip} pointerEvents="none" />

      <View style={styles.inner}>
        {/* Total Balance Row */}
        <Pressable
          onPress={onPressAccounts}
          accessibilityRole="button"
          accessibilityLabel="View all active accounts"
          style={({ pressed }) => [styles.balanceBlock, pressed && { opacity: 0.82 }]}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Total Balance</Text>
            <View style={styles.accountsPill}>
              <Text style={styles.accountsPillText}>Active accounts</Text>
              <AppIcon name="chevronRight" size={12} color={Colors.emerald} />
            </View>
          </View>
          <AmountText value={netWorth} style={styles.balance} />
        </Pressable>

        {/* Current vs Previous Month Pill */}
        <View
          style={[
            styles.comparePill,
            isLess && styles.comparePillGood,
            isMore && styles.comparePillAlert,
          ]}>
          <View
            style={[
              styles.compareIconDot,
              isLess && { backgroundColor: Colors.emerald },
              isMore && { backgroundColor: Colors.terracotta },
            ]}>
            <AppIcon
              name={isLess ? 'trendingDown' : isMore ? 'trendingUp' : 'info'}
              size={12}
              color={Colors.white}
            />
          </View>
          <View style={styles.compareTextWrap}>
            <Text
              style={[
                styles.compareText,
                isLess && { color: Colors.emeraldDark },
                isMore && { color: Colors.terracotta },
              ]}
              numberOfLines={1}>
              {comparisonText}
            </Text>
            {showCompareSub ? (
              <Text style={styles.compareSub}>{comparison.rangeLabel} vs last month</Text>
            ) : null}
          </View>
        </View>

        {/* Clean 2x2 Summary Grid */}
        <View style={styles.grid}>
          <View style={styles.gridRow}>
            <View style={[styles.tile, styles.tileIncome]}>
              <View style={styles.tileHeader}>
                <View style={[styles.tileDot, { backgroundColor: Colors.emerald }]} />
                <Text style={styles.tileLabel}>Monthly Income</Text>
              </View>
              <AmountText
                value={monthIncome}
                compact
                style={[styles.tileValue, { color: Colors.emerald }]}
              />
            </View>

            <View style={[styles.tile, styles.tileExpense]}>
              <View style={styles.tileHeader}>
                <View style={[styles.tileDot, { backgroundColor: Colors.terracotta }]} />
                <Text style={styles.tileLabel}>Total Expenses</Text>
              </View>
              <AmountText
                value={monthExpense}
                compact
                style={[styles.tileValue, { color: Colors.terracotta }]}
              />
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.tile}>
              <View style={styles.tileHeader}>
                <View style={[styles.tileDot, { backgroundColor: Colors.charcoal }]} />
                <Text style={styles.tileLabel}>Total Savings</Text>
              </View>
              <AmountText
                value={totalSavings}
                compact
                style={[
                  styles.tileValue,
                  { color: totalSavings >= 0 ? Colors.charcoal : Colors.terracotta },
                ]}
              />
            </View>

            <View style={[styles.tile, styles.tileGold]}>
              <View style={styles.tileHeader}>
                <View style={[styles.tileDot, { backgroundColor: Colors.goldDark }]} />
                <Text style={styles.tileLabel}>Savings Rate</Text>
              </View>
              <Text style={[styles.tileValue, { color: Colors.goldDark }]}>
                {state.hideAmounts ? '•••%' : `${savingsRate.toFixed(savingsRate % 1 === 0 ? 0 : 1)}%`}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FCFBFA', // Soft Ivory base
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: '#DDE8E4',
    overflow: 'hidden',
    ...CardShadow,
  },
  emeraldWashTopRight: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(15, 92, 77, 0.10)',
    top: -120,
    right: -80,
  },
  emeraldWashMid: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(15, 92, 77, 0.05)',
    bottom: -110,
    left: -70,
  },
  goldAccentRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: 'rgba(198, 161, 91, 0.28)',
    top: -50,
    right: -35,
  },
  emeraldAccentStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 4,
    backgroundColor: Colors.emerald,
  },
  inner: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  balanceBlock: {
    gap: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  accountsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(15, 92, 77, 0.09)',
  },
  accountsPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.emerald,
  },
  balance: {
    ...Typography.hero,
    fontSize: 36,
    lineHeight: 42,
    color: Colors.charcoal,
  },
  comparePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  comparePillGood: {
    backgroundColor: '#E8F3EF',
    borderColor: '#C4DED6',
  },
  comparePillAlert: {
    backgroundColor: Colors.terracottaLight,
    borderColor: '#EBD0CB',
  },
  compareIconDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.slate,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  compareText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  compareSub: {
    fontSize: 10.5,
    color: Colors.slate,
    marginTop: 1,
  },
  grid: {
    gap: Spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  tile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    gap: 4,
  },
  tileIncome: {
    borderColor: '#D6E6E0',
    backgroundColor: '#FAFCFB',
  },
  tileExpense: {
    borderColor: '#EFDBD7',
    backgroundColor: '#FDFBFB',
  },
  tileGold: {
    borderColor: '#ECE0C6',
    backgroundColor: '#FCF9F2',
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tileDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tileLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: Colors.slate,
  },
  tileValue: {
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
