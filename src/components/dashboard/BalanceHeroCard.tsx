import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';

interface BalanceHeroCardProps {
  netWorth: number;
  monthIncome: number;
  monthExpense: number;
  onPressAccounts: () => void;
}

export function BalanceHeroCard({
  netWorth,
  monthIncome,
  monthExpense,
  onPressAccounts,
}: BalanceHeroCardProps) {
  const savingsRate =
    monthIncome > 0 ? Math.max(-100, Math.round(((monthIncome - monthExpense) / monthIncome) * 100)) : 0;

  return (
    <Card tone="emerald" rounded="xl" padded={false} style={styles.card}>
      {/* Subtle decorative Champagne Gold corner arc */}
      <View style={styles.decorCircleLarge} pointerEvents="none" />
      <View style={styles.decorCircleSmall} pointerEvents="none" />

      <View style={styles.inner}>
        <View style={styles.topRow}>
          <Text style={styles.label}>Total Balance</Text>
          <View style={styles.rateBadge}>
            <AppIcon name="sparkle" size={13} color={Colors.gold} />
            <Text style={styles.rateText}>{savingsRate}% saved</Text>
          </View>
        </View>

        <Pressable onPress={onPressAccounts} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
          <AmountText value={netWorth} style={styles.balance} />
          <View style={styles.accountsHint}>
            <Text style={styles.accountsHintText}>Across all accounts</Text>
            <AppIcon name="chevronRight" size={13} color="rgba(255,255,255,0.72)" />
          </View>
        </Pressable>

        <View style={styles.divider} />

        <View style={styles.flowRow}>
          <View style={styles.flowItem}>
            <View style={styles.flowIconIncome}>
              <AppIcon name="incomeArrow" size={15} color={Colors.white} />
            </View>
            <View style={styles.flowText}>
              <Text style={styles.flowLabel}>Income</Text>
              <AmountText value={monthIncome} compact style={styles.flowValue} />
            </View>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.flowItem}>
            <View style={styles.flowIconExpense}>
              <AppIcon name="expenseArrow" size={15} color="#FFD7D0" />
            </View>
            <View style={styles.flowText}>
              <Text style={styles.flowLabel}>Expenses</Text>
              <AmountText value={monthExpense} compact style={styles.flowValue} />
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: 'rgba(198, 161, 91, 0.22)',
    top: -70,
    right: -55,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    bottom: -40,
    left: -30,
  },
  inner: {
    padding: Spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  label: {
    ...Typography.caption,
    color: 'rgba(255, 255, 255, 0.78)',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  rateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(198, 161, 91, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(198, 161, 91, 0.38)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  rateText: {
    ...Typography.micro,
    color: '#F3DFB4',
  },
  balance: {
    ...Typography.hero,
    color: Colors.white,
    marginTop: 2,
  },
  accountsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  accountsHintText: {
    ...Typography.caption,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    marginVertical: Spacing.lg,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flowItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flowIconIncome: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowIconExpense: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(200, 90, 74, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowText: {
    flex: 1,
    minWidth: 0,
  },
  flowLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.74)',
    fontWeight: '500',
  },
  flowValue: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.white,
    marginTop: 1,
  },
  verticalDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    marginHorizontal: Spacing.md,
  },
});
