import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { SavingsGoal } from '@/types/finance';

interface GoalsPreviewRowProps {
  monthlySavings: number;
  monthlyTarget: number;
  emergencyGoal?: SavingsGoal;
  onPressGoals: () => void;
}

export function GoalsPreviewRow({
  monthlySavings,
  monthlyTarget,
  emergencyGoal,
  onPressGoals,
}: GoalsPreviewRowProps) {
  const hasMonthly = monthlyTarget > 0;
  const safeMonthlySaved = Math.max(0, monthlySavings);
  const monthlyRatio = hasMonthly ? safeMonthlySaved / monthlyTarget : 0;
  const monthlyPct = Math.min(100, Math.round(monthlyRatio * 100));

  const hasEmergency = Boolean(emergencyGoal && emergencyGoal.target > 0);
  const emergencySaved = emergencyGoal?.saved ?? 0;
  const emergencyTarget = emergencyGoal?.target ?? 0;
  const emergencyRatio = hasEmergency ? emergencySaved / emergencyTarget : 0;
  const emergencyPct = Math.min(100, Math.round(emergencyRatio * 100));

  return (
    <View style={styles.row}>
      <Pressable
        style={styles.flexOne}
        onPress={onPressGoals}
        accessibilityRole="button"
        accessibilityLabel="Open savings goals">
        <Card rounded="lg" style={styles.card}>
          <View style={styles.top}>
            <View style={styles.emeraldIcon}>
              <AppIcon name="savings" size={16} color={Colors.emerald} />
            </View>
            {hasMonthly ? <Text style={styles.pctEmerald}>{monthlyPct}%</Text> : null}
          </View>
          <Text style={styles.label} numberOfLines={1}>
            Monthly Saving
          </Text>
          {hasMonthly ? (
            <>
              <AmountText value={safeMonthlySaved} compact style={styles.value} />
              <ProgressBar progress={monthlyRatio} color={Colors.emerald} height={7} />
              <Text style={styles.target}>
                of <AmountText value={monthlyTarget} compact style={styles.targetBold} /> target
              </Text>
            </>
          ) : (
            <Text style={styles.emptyHint}>Tap to set a target</Text>
          )}
        </Card>
      </Pressable>

      <Pressable
        style={styles.flexOne}
        onPress={onPressGoals}
        accessibilityRole="button"
        accessibilityLabel="Open savings goals">
        <Card tone="gold" rounded="lg" style={styles.card}>
          <View style={styles.top}>
            <View style={styles.goldIcon}>
              <AppIcon name="shield" size={16} color={Colors.goldDark} />
            </View>
            {hasEmergency ? <Text style={styles.pctGold}>{emergencyPct}%</Text> : null}
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {emergencyGoal?.name ?? 'Savings Goal'}
          </Text>
          {hasEmergency ? (
            <>
              <AmountText value={emergencySaved} compact style={styles.value} />
              <ProgressBar
                progress={emergencyRatio}
                color={Colors.goldDark}
                trackColor="rgba(255,255,255,0.65)"
                height={7}
              />
              <Text style={[styles.target, { color: Colors.goldDark }]}>
                of <AmountText value={emergencyTarget} compact style={styles.targetBold} /> goal
              </Text>
            </>
          ) : (
            <Text style={[styles.emptyHint, { color: Colors.goldDark }]}>Tap to create a goal</Text>
          )}
        </Card>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  card: {
    padding: Spacing.md,
    gap: 6,
    minHeight: 132,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  emeraldIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: Colors.emeraldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goldIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctEmerald: {
    ...Typography.micro,
    color: Colors.emerald,
    fontVariant: ['tabular-nums'],
  },
  pctGold: {
    ...Typography.micro,
    color: Colors.goldDark,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  value: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.charcoal,
    marginBottom: 2,
  },
  target: {
    fontSize: 11,
    color: Colors.slate,
  },
  targetBold: {
    fontWeight: '700',
    color: Colors.charcoal,
  },
  emptyHint: {
    ...Typography.caption,
    color: Colors.slate,
    marginTop: 6,
  },
});
