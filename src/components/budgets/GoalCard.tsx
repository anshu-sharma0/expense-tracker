import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { SavingsGoal } from '@/types/finance';
import {
  BudgetCycleBounds,
  GOAL_MILESTONES,
  computeGoalCompletionLabel,
} from '@/utils/budgetCycle';

interface GoalCardProps {
  goal: SavingsGoal;
  effectiveSaved: number;
  cycle: BudgetCycleBounds;
  onAddFunds?: () => void;
  onEdit?: () => void;
}

export function GoalCard({ goal, effectiveSaved, cycle, onAddFunds, onEdit }: GoalCardProps) {
  const safeSaved = Math.max(0, effectiveSaved);
  const remaining = Math.max(0, goal.target - safeSaved);
  const exactPct = goal.target > 0 ? Math.round((safeSaved / goal.target) * 100) : 0;
  const completed = safeSaved >= goal.target;
  const isMonthly = goal.kind === 'monthly';

  const completionLabel = computeGoalCompletionLabel(goal, cycle, safeSaved);

  return (
    <Card
      rounded="lg"
      tone={isMonthly ? 'white' : 'gold'}
      style={[styles.card, isMonthly && styles.monthlyCard]}>
      {/* Top Row */}
      <View style={styles.topRow}>
        <View style={[styles.iconWell, isMonthly ? styles.monthlyIconWell : styles.goldIconWell]}>
          <AppIcon
            name={goal.icon}
            size={21}
            color={isMonthly ? Colors.emerald : Colors.goldDark}
          />
        </View>
        <View style={styles.titleCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {goal.name}
            </Text>
            {isMonthly ? (
              <View style={styles.autoTag}>
                <Text style={styles.autoTagText}>Auto</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.note, !isMonthly && { color: Colors.goldDark }]} numberOfLines={1}>
            {goal.note ?? (isMonthly ? 'Linked to cycle Total Savings' : 'Cumulative tracker')}
          </Text>
        </View>
        <View style={[styles.pctPill, completed && styles.pctPillDone]}>
          <Text style={[styles.pctText, completed && styles.pctTextDone]}>{exactPct}%</Text>
        </View>
      </View>

      {/* Saved vs Remaining Split */}
      <View style={styles.statsRow}>
        <View style={styles.statBlock}>
          <Text style={[styles.statLabel, !isMonthly && { color: Colors.goldDark }]}>Saved</Text>
          <AmountText value={safeSaved} style={styles.statValue} />
        </View>
        <View style={styles.statRight}>
          <Text style={[styles.statLabel, !isMonthly && { color: Colors.goldDark }]}>
            {completed ? 'Target' : 'Remaining'}
          </Text>
          <AmountText
            value={completed ? goal.target : remaining}
            style={[
              styles.statValueSecondary,
              completed && { color: Colors.emerald },
            ]}
          />
        </View>
      </View>

      {/* Visual Progress Bar */}
      <ProgressBar
        progress={goal.target > 0 ? Math.min(1, safeSaved / goal.target) : 0}
        color={completed ? Colors.emerald : isMonthly ? Colors.emerald : Colors.goldDark}
        trackColor={isMonthly ? Colors.emeraldLight : 'rgba(255,255,255,0.68)'}
        height={10}
      />

      {/* Milestone Tags (25% / 50% / 75% / 100%) */}
      <View style={styles.milestonesRow}>
        {GOAL_MILESTONES.map((m) => {
          const hit = exactPct >= m;
          return (
            <View
              key={m}
              style={[
                styles.milestonePill,
                hit
                  ? isMonthly
                    ? styles.milestoneHitEmerald
                    : styles.milestoneHitGold
                  : styles.milestonePending,
              ]}>
              {hit ? (
                <AppIcon
                  name="check"
                  size={10}
                  color={isMonthly ? Colors.white : Colors.white}
                />
              ) : null}
              <Text
                style={[
                  styles.milestoneText,
                  hit && styles.milestoneTextHit,
                ]}>
                {m}%
              </Text>
            </View>
          );
        })}
      </View>

      {/* Footer: Dynamic Target Completion Date + Action */}
      <View style={styles.footerRow}>
        <View style={styles.dateBadge}>
          <AppIcon
            name="calendar"
            size={12}
            color={isMonthly ? Colors.emerald : Colors.goldDark}
          />
          <Text style={[styles.dateText, !isMonthly && { color: Colors.goldDark }]}>
            {completionLabel}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {onEdit ? (
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${goal.name}`}
              hitSlop={6}
              style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.72 }]}>
              <AppIcon name="edit" size={14} color={Colors.slate} />
            </Pressable>
          ) : null}
          {!isMonthly && onAddFunds ? (
            <Pressable
              onPress={onAddFunds}
              accessibilityRole="button"
              accessibilityLabel={`Add funds to ${goal.name}`}
              style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.78 }]}>
              <AppIcon name="plus" size={13} color={Colors.white} />
              <Text style={styles.addBtnText}>Add Funds</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  monthlyCard: {
    borderColor: '#D4E4DF',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWell: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthlyIconWell: {
    backgroundColor: Colors.emeraldLight,
  },
  goldIconWell: {
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: '#EADDC2',
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  autoTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  autoTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: Colors.emerald,
    textTransform: 'uppercase',
  },
  note: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.slate,
  },
  pctPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pctPillDone: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C5DDD6',
  },
  pctText: {
    ...Typography.micro,
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  pctTextDone: {
    color: Colors.emerald,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  statBlock: {
    gap: 1,
  },
  statRight: {
    alignItems: 'flex-end',
    gap: 1,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.slate,
  },
  statValue: {
    fontSize: 21,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  statValueSecondary: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  milestonesRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  milestonePill: {
    flex: 1,
    minHeight: 26,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  milestonePending: {
    backgroundColor: 'rgba(255,255,255,0.58)',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  milestoneHitEmerald: {
    backgroundColor: Colors.emerald,
  },
  milestoneHitGold: {
    backgroundColor: Colors.goldDark,
  },
  milestoneText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.slateLight,
    fontVariant: ['tabular-nums'],
  },
  milestoneTextHit: {
    color: Colors.white,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.emerald,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emerald,
  },
  addBtnText: {
    ...Typography.micro,
    color: Colors.white,
  },
});
