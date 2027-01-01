import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { SavingsGoal } from '@/types/finance';
import { formatShortDate } from '@/utils/format';

interface GoalCardProps {
  goal: SavingsGoal;
  onAddFunds: () => void;
  onLongPress?: () => void;
}

export function GoalCard({ goal, onAddFunds, onLongPress }: GoalCardProps) {
  const ratio = goal.target > 0 ? goal.saved / goal.target : 0;
  const pct = Math.min(100, Math.round(ratio * 100));
  const completed = goal.saved >= goal.target;

  return (
    <Pressable onLongPress={onLongPress} delayLongPress={450}>
      <Card rounded="lg" style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.iconWell}>
            <AppIcon name={goal.icon} size={22} color={Colors.goldDark} />
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.name}>{goal.name}</Text>
            <Text style={styles.note} numberOfLines={1}>
              {goal.note ?? `Target · ${formatShortDate(goal.targetDate)}`}
            </Text>
          </View>
          <View style={[styles.pctPill, completed && styles.pctPillDone]}>
            <Text style={[styles.pctText, completed && styles.pctTextDone]}>{pct}%</Text>
          </View>
        </View>

        <View style={styles.amountRow}>
          <AmountText value={goal.saved} style={styles.saved} />
          <Text style={styles.targetLabel}>
            of <AmountText value={goal.target} compact style={styles.targetAmount} />
          </Text>
        </View>

        <ProgressBar
          progress={ratio}
          color={completed ? Colors.emerald : Colors.gold}
          trackColor={Colors.goldLight}
          height={10}
        />

        <View style={styles.footerRow}>
          <Text style={styles.dateText}>Due {formatShortDate(goal.targetDate)}</Text>
          <Pressable
            onPress={onAddFunds}
            accessibilityRole="button"
            accessibilityLabel={`Add funds to ${goal.name}`}
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.78 }]}>
            <AppIcon name="plus" size={14} color={Colors.emerald} />
            <Text style={styles.addBtnText}>Add Funds</Text>
          </Pressable>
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
  iconWell: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: '#EADDC2',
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
  note: {
    ...Typography.caption,
    color: Colors.slate,
  },
  pctPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldLight,
  },
  pctPillDone: {
    backgroundColor: Colors.emeraldLight,
  },
  pctText: {
    ...Typography.micro,
    color: Colors.goldDark,
    fontVariant: ['tabular-nums'],
  },
  pctTextDone: {
    color: Colors.emerald,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  saved: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  targetLabel: {
    ...Typography.caption,
    color: Colors.slate,
  },
  targetAmount: {
    fontWeight: '600',
    color: Colors.charcoal,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  dateText: {
    ...Typography.caption,
    color: Colors.slate,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  addBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
});

export const GOAL_TOUCH_MIN = TouchTarget.min;
