import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { Budget, Category } from '@/types/finance';

interface BudgetCardProps {
  budget: Budget;
  category: Category;
  spent: number;
  onPress: () => void;
}

export function BudgetCard({ budget, category, spent, onPress }: BudgetCardProps) {
  const ratio = budget.limit > 0 ? spent / budget.limit : 0;
  const remaining = budget.limit - spent;
  const isOver = ratio >= 1;
  const isWarning = ratio >= 0.8 && ratio < 1;

  const barColor = isOver ? Colors.terracotta : isWarning ? Colors.gold : Colors.emerald;
  const statusColor = isOver ? Colors.terracotta : isWarning ? Colors.goldDark : Colors.emerald;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
      <Card rounded="lg" style={styles.card}>
        <View style={styles.topRow}>
          <View style={[styles.iconWrap, { backgroundColor: category.tint }]}>
            <AppIcon name={category.icon} size={20} color={category.color} />
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.name}>{category.name}</Text>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {isOver ? 'Over limit' : isWarning ? 'Approaching limit' : `${Math.round(ratio * 100)}% used`}
            </Text>
          </View>
          <View style={styles.amountCol}>
            <AmountText value={spent} style={styles.spent} />
            <Text style={styles.ofLabel}>
              of <AmountText value={budget.limit} compact style={styles.limitText} />
            </Text>
          </View>
        </View>

        <View style={styles.barWrap}>
          <ProgressBar progress={ratio} color={barColor} height={8} />
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerLabel}>{isOver ? 'Exceeded by' : 'Remaining'}</Text>
          <AmountText
            value={Math.abs(remaining)}
            style={[styles.footerValue, isOver && { color: Colors.terracotta }]}
          />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  statusText: {
    ...Typography.caption,
    fontSize: 12,
  },
  amountCol: {
    alignItems: 'flex-end',
    gap: 1,
  },
  spent: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  ofLabel: {
    fontSize: 12,
    color: Colors.slate,
  },
  limitText: {
    fontSize: 12,
    color: Colors.slate,
    fontWeight: '600',
  },
  barWrap: {
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  footerLabel: {
    ...Typography.caption,
    color: Colors.slate,
  },
  footerValue: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
});
