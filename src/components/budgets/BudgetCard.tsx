import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { Budget, Category } from '@/types/finance';
import { getBudgetThresholdMeta } from '@/utils/budgetCycle';
import { formatCurrency } from '@/utils/format';

interface BudgetCardProps {
  budget: Budget;
  category: Category;
  spent: number;
  totalCycleExpense: number;
  onPress: () => void;
}

export function BudgetCard({
  budget,
  category,
  spent,
  totalCycleExpense,
  onPress,
}: BudgetCardProps) {
  const { state } = useMoney();
  const safeSpent = Math.max(0, spent);
  const exactPct = budget.limit > 0 ? (safeSpent / budget.limit) * 100 : 0;
  const roundedPct = Math.round(exactPct); // Intentionally NOT capped at 100%
  const spendSharePct =
    totalCycleExpense > 0 ? Math.round((safeSpent / totalCycleExpense) * 100) : 0;

  const remaining = budget.limit - safeSpent;
  const isExceeded = exactPct > 100;
  const meta = getBudgetThresholdMeta(exactPct);

  const overAmountStr = formatCurrency(Math.abs(remaining), state.currency, {
    hide: state.hideAmounts,
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${category.name} budget, ${roundedPct}% used`}
      style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
      <Card
        rounded="lg"
        style={[
          styles.card,
          isExceeded && styles.cardExceeded,
        ]}>
        {/* Header Row */}
        <View style={styles.topRow}>
          <View style={[styles.iconWrap, { backgroundColor: category.tint }]}>
            <AppIcon name={category.icon} size={20} color={category.color} />
          </View>

          <View style={styles.titleCol}>
            <Text style={styles.name} numberOfLines={1}>
              {category.name}
            </Text>
            <View style={styles.badgesRow}>
              {/* Threshold Alert Badge */}
              <View
                style={[
                  styles.alertBadge,
                  { backgroundColor: meta.bgColor, borderColor: meta.borderColor },
                ]}>
                <Text style={[styles.alertBadgeText, { color: meta.textColor }]}>
                  {meta.badgeLabel}
                </Text>
              </View>

              {/* Separate Spend Share % pill (distinct from Budget Used %) */}
              <View style={styles.sharePill}>
                <Text style={styles.shareText}>{spendSharePct}% of spend</Text>
              </View>
            </View>
          </View>

          <View style={styles.amountCol}>
            <AmountText value={safeSpent} style={[styles.spent, isExceeded && { color: '#B84233' }]} />
            <Text style={styles.ofLabel}>
              of <AmountText value={budget.limit} compact style={styles.limitText} />
            </Text>
          </View>
        </View>

        {/* Progress Bar (visual track fills cleanly; percentage is NEVER capped at 100%) */}
        <View style={styles.barSection}>
          <ProgressBar
            progress={Math.min(1, exactPct / 100)}
            color={meta.barColor}
            trackColor={isExceeded ? '#F3DAD5' : Colors.surfaceMuted}
            height={9}
          />
          {isExceeded ? (
            <View style={styles.exceededMarker} pointerEvents="none" />
          ) : null}
        </View>

        {/* Footer with uncapped Budget Used % and exact Over/Remaining amount */}
        <View style={styles.footerRow}>
          {isExceeded ? (
            <View style={styles.exceededMsgRow}>
              <AppIcon name="warning" size={13} color="#B84233" />
              <Text style={styles.exceededMsg}>
                Over budget by {overAmountStr} · {roundedPct}% used
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.usedLabel}>
                <Text style={[styles.usedStrong, { color: meta.textColor }]}>{roundedPct}% used</Text>
                {'  ·  '}
                {remaining === 0 ? 'Limit reached' : 'Remaining'}
              </Text>
              <AmountText
                value={Math.abs(remaining)}
                style={[styles.footerValue, { color: remaining === 0 ? '#BE5621' : Colors.emerald }]}
              />
            </>
          )}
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
  cardExceeded: {
    borderColor: '#E6BEB7',
    backgroundColor: '#FFFDFC',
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
    minWidth: 0,
    gap: 4,
  },
  name: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    alignItems: 'center',
  },
  alertBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sharePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  shareText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
    fontVariant: ['tabular-nums'],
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
    fontSize: 11.5,
    color: Colors.slate,
  },
  limitText: {
    fontSize: 11.5,
    color: Colors.slate,
    fontWeight: '600',
  },
  barSection: {
    position: 'relative',
    justifyContent: 'center',
  },
  exceededMarker: {
    position: 'absolute',
    right: 0,
    width: 4,
    height: 13,
    borderRadius: 2,
    backgroundColor: '#9E2E21',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  usedLabel: {
    ...Typography.caption,
    color: Colors.slate,
    fontSize: 12.5,
  },
  usedStrong: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footerValue: {
    ...Typography.caption,
    fontWeight: '700',
  },
  exceededMsgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  exceededMsg: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B84233',
    fontVariant: ['tabular-nums'],
  },
});
