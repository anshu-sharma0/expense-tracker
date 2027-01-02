import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { BudgetSnapshot } from '@/utils/dashboardMetrics';

interface BudgetSnapshotCardProps {
  snapshot: BudgetSnapshot;
  onPress: () => void;
}

export function BudgetSnapshotCard({ snapshot, onPress }: BudgetSnapshotCardProps) {
  const hasLimit = snapshot.totalLimit > 0;
  const isOver = hasLimit && snapshot.ratio >= 1;
  const isWarning = hasLimit && snapshot.ratio >= 0.8 && !isOver;
  const barColor = isOver ? Colors.terracotta : isWarning ? Colors.gold : Colors.emerald;
  const pct = hasLimit ? Math.round(snapshot.ratio * 100) : 0;

  if (!hasLimit) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Set monthly budget"
        style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
        <Card rounded="lg" style={styles.card}>
          <View style={styles.header}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Monthly Budget</Text>
              <Text style={styles.subtitle}>
                Set a spending limit to see your safe daily allowance.
              </Text>
            </View>
            <View style={styles.safePill}>
              <Text style={styles.safeLabel}>Set up</Text>
              <AppIcon name="chevronRight" size={14} color={Colors.emerald} />
            </View>
          </View>
        </Card>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open monthly budgets"
      style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
      <Card rounded="lg" style={styles.card}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Monthly Budget</Text>
            <Text style={styles.subtitle}>
              <AmountText value={snapshot.totalSpent} compact style={styles.spentStrong} /> of{' '}
              <AmountText value={snapshot.totalLimit} compact style={styles.limitText} /> · {pct}% used
            </Text>
          </View>

          <View style={[styles.safePill, isOver && styles.safePillOver]}>
            <Text style={[styles.safeLabel, isOver && { color: Colors.terracotta }]}>
              Safe / day
            </Text>
            <AmountText
              value={snapshot.safeDailySpend}
              compact
              style={[styles.safeValue, isOver && { color: Colors.terracotta }]}
            />
          </View>
        </View>

        <ProgressBar progress={snapshot.ratio} color={barColor} height={9} />

        <View style={styles.footer}>
          <View style={styles.footerLeft}>
            <Text style={styles.footerText}>
              {isOver ? 'Over limit by ' : 'Remaining '}
              <AmountText
                value={Math.abs(snapshot.remaining)}
                compact
                style={[styles.footerStrong, isOver && { color: Colors.terracotta }]}
              />
            </Text>
          </View>
          <View style={styles.daysRow}>
            <Text style={styles.daysText}>{snapshot.daysLeft} days left</Text>
            <AppIcon name="chevronRight" size={13} color={Colors.slateLight} />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.slate,
  },
  spentStrong: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  limitText: {
    color: Colors.slate,
    fontWeight: '600',
  },
  safePill: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'flex-end',
    minWidth: 92,
  },
  safePillOver: {
    backgroundColor: Colors.terracottaLight,
    borderColor: '#EBD0CB',
  },
  safeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.emerald,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  safeValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.emeraldDark,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLeft: {
    flex: 1,
  },
  footerText: {
    ...Typography.caption,
    color: Colors.slate,
  },
  footerStrong: {
    color: Colors.emerald,
    fontWeight: '700',
  },
  daysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  daysText: {
    ...Typography.caption,
    color: Colors.slateLight,
  },
});
