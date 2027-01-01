import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BudgetCard } from '@/components/budgets/BudgetCard';
import { GoalCard } from '@/components/budgets/GoalCard';
import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PillButton } from '@/components/ui/PillButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { AppIconName, Budget, SavingsGoal } from '@/types/finance';
import { addDays, formatMonthLabel, toDateKey } from '@/utils/format';

type Segment = 'budgets' | 'goals';

const GOAL_ICONS: AppIconName[] = ['shield', 'travel', 'star', 'homeBill', 'goal', 'savings'];

export default function BudgetsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const {
    state,
    spentByCategory,
    getCategory,
    upsertBudget,
    deleteBudget,
    addGoal,
    contributeGoal,
    deleteGoal,
  } = useMoney();

  const [segment, setSegment] = useState<Segment>(params.tab === 'goals' ? 'goals' : 'budgets');

  useEffect(() => {
    if (params.tab === 'goals') setSegment('goals');
  }, [params.tab]);

  // Budget Modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [budgetLimitInput, setBudgetLimitInput] = useState('');

  // Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalIcon, setGoalIcon] = useState<AppIconName>('star');

  // Contribute Modal
  const [contributeTarget, setContributeTarget] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('5000');

  const expenseCategories = useMemo(
    () => state.categories.filter((c) => c.type === 'expense' && !c.parentId),
    [state.categories]
  );

  const budgetRows = useMemo(() => {
    return state.budgets
      .map((budget) => ({
        budget,
        category: getCategory(budget.categoryId),
        spent: spentByCategory[budget.categoryId] ?? 0,
      }))
      .filter((r): r is typeof r & { category: NonNullable<typeof r.category> } => Boolean(r.category));
  }, [state.budgets, spentByCategory, getCategory]);

  const budgetTotals = useMemo(() => {
    const limit = budgetRows.reduce((s, r) => s + r.budget.limit, 0);
    const spent = budgetRows.reduce((s, r) => s + r.spent, 0);
    return { limit, spent, remaining: limit - spent, ratio: limit > 0 ? spent / limit : 0 };
  }, [budgetRows]);

  const goalTotals = useMemo(() => {
    const target = state.goals.reduce((s, g) => s + g.target, 0);
    const saved = state.goals.reduce((s, g) => s + g.saved, 0);
    return { target, saved, ratio: target > 0 ? saved / target : 0 };
  }, [state.goals]);

  const openNewBudget = () => {
    setEditingBudget(null);
    const usedIds = new Set(state.budgets.map((b) => b.categoryId));
    const available = expenseCategories.find((c) => !usedIds.has(c.id)) ?? expenseCategories[0];
    setSelectedCatId(available?.id ?? '');
    setBudgetLimitInput('10000');
    setBudgetModalOpen(true);
  };

  const openEditBudget = (budget: Budget) => {
    setEditingBudget(budget);
    setSelectedCatId(budget.categoryId);
    setBudgetLimitInput(String(budget.limit));
    setBudgetModalOpen(true);
  };

  const saveBudget = () => {
    const parsed = Number(budgetLimitInput.replace(/[^0-9.]/g, ''));
    if (!selectedCatId || !Number.isFinite(parsed) || parsed <= 0) return;
    upsertBudget(selectedCatId, Math.round(parsed));
    setBudgetModalOpen(false);
  };

  const saveGoal = () => {
    const target = Number(goalTarget.replace(/[^0-9.]/g, ''));
    const saved = Number(goalSaved.replace(/[^0-9.]/g, '')) || 0;
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) return;
    addGoal({
      name: goalName.trim(),
      target: Math.round(target),
      saved: Math.round(saved),
      targetDate: toDateKey(addDays(new Date(), 180)),
      icon: goalIcon,
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('');
    setGoalModalOpen(false);
  };

  const submitContribution = () => {
    if (!contributeTarget) return;
    const amt = Number(contribAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) return;
    contributeGoal(contributeTarget.id, Math.round(amt));
    setContributeTarget(null);
  };

  const now = new Date();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        eyebrow={formatMonthLabel(now.getFullYear(), now.getMonth())}
        title="Budgets"
        rightElement={
          <Pressable
            onPress={segment === 'budgets' ? openNewBudget : () => setGoalModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={segment === 'budgets' ? 'Add monthly budget' : 'Add savings goal'}
            style={({ pressed }) => [styles.addIconBtn, pressed && { opacity: 0.8 }]}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Segmented Control */}
        <View style={styles.segmentTrack}>
          <Pressable
            onPress={() => setSegment('budgets')}
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'budgets' }}
            style={[styles.segmentBtn, segment === 'budgets' && styles.segmentBtnActive]}>
            <Text style={[styles.segmentText, segment === 'budgets' && styles.segmentTextActive]}>
              Monthly Limits
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSegment('goals')}
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'goals' }}
            style={[styles.segmentBtn, segment === 'goals' && styles.segmentBtnActive]}>
            <Text style={[styles.segmentText, segment === 'goals' && styles.segmentTextActive]}>
              Savings Goals
            </Text>
          </Pressable>
        </View>

        {segment === 'budgets' ? (
          <>
            {/* Summary Card */}
            <Card rounded="xl" style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View>
                  <Text style={styles.summaryEyebrow}>Total Monthly Plan</Text>
                  <AmountText value={budgetTotals.spent} style={styles.summaryHero} />
                </View>
                <View style={styles.summaryRight}>
                  <Text style={styles.summaryEyebrow}>Allocated</Text>
                  <AmountText value={budgetTotals.limit} compact style={styles.summarySub} />
                </View>
              </View>

              <ProgressBar
                progress={budgetTotals.ratio}
                color={
                  budgetTotals.ratio >= 1
                    ? Colors.terracotta
                    : budgetTotals.ratio >= 0.8
                      ? Colors.gold
                      : Colors.emerald
                }
                height={10}
              />

              <View style={styles.summaryFooter}>
                <Text style={styles.summaryFootText}>
                  {budgetTotals.remaining >= 0 ? 'Left to spend this month' : 'Over allocated limit'}
                </Text>
                <AmountText
                  value={Math.abs(budgetTotals.remaining)}
                  style={[
                    styles.summaryFootVal,
                    { color: budgetTotals.remaining >= 0 ? Colors.emerald : Colors.terracotta },
                  ]}
                />
              </View>
            </Card>

            {budgetRows.length === 0 ? (
              <Card rounded="lg">
                <EmptyState
                  icon="budgets"
                  title="No budgets yet"
                  description="Set calm monthly limits for your key spending categories."
                  actionLabel="Create Budget"
                  onAction={openNewBudget}
                />
              </Card>
            ) : (
              budgetRows.map(({ budget, category, spent }) => (
                <BudgetCard
                  key={budget.id}
                  budget={budget}
                  category={category}
                  spent={spent}
                  onPress={() => openEditBudget(budget)}
                />
              ))
            )}
          </>
        ) : (
          <>
            {/* Goals Champagne Gold Hero */}
            <Card tone="gold" rounded="xl" style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View>
                  <Text style={[styles.summaryEyebrow, { color: Colors.goldDark }]}>
                    Combined Goals Progress
                  </Text>
                  <AmountText value={goalTotals.saved} style={styles.summaryHero} />
                </View>
                <View style={styles.goldPctBadge}>
                  <Text style={styles.goldPctText}>{Math.round(goalTotals.ratio * 100)}%</Text>
                </View>
              </View>
              <ProgressBar
                progress={goalTotals.ratio}
                color={Colors.goldDark}
                trackColor="rgba(255,255,255,0.65)"
                height={10}
              />
              <View style={styles.summaryFooter}>
                <Text style={[styles.summaryFootText, { color: Colors.goldDark }]}>
                  Target across {state.goals.length} goals
                </Text>
                <AmountText value={goalTotals.target} compact style={styles.summaryFootValGold} />
              </View>
            </Card>

            {state.goals.length === 0 ? (
              <Card rounded="lg">
                <EmptyState
                  icon="goal"
                  title="Start a savings goal"
                  description="Reserve money for peace of mind, travel, or milestones."
                  actionLabel="New Goal"
                  onAction={() => setGoalModalOpen(true)}
                />
              </Card>
            ) : (
              state.goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onAddFunds={() => {
                    setContribAmount('5000');
                    setContributeTarget(goal);
                  }}
                  onLongPress={() => deleteGoal(goal.id)}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Add / Edit Budget Modal */}
      <Modal
        visible={budgetModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBudgetModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setBudgetModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBudget ? 'Update Limit' : 'New Monthly Limit'}
              </Text>
              <Pressable onPress={() => setBudgetModalOpen(false)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>

            {!editingBudget ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {expenseCategories.map((cat) => {
                  const active = selectedCatId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setSelectedCatId(cat.id)}
                      style={[styles.catChip, active && styles.catChipActive]}>
                      <AppIcon
                        name={cat.icon}
                        size={15}
                        color={active ? Colors.white : cat.color}
                      />
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <Text style={styles.inputLabel}>Monthly limit ({state.currency.symbol})</Text>
            <TextInput
              value={budgetLimitInput}
              onChangeText={setBudgetLimitInput}
              keyboardType="numeric"
              placeholder="10000"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <View style={styles.modalBtnStack}>
              <PillButton label="Save Limit" onPress={saveBudget} fullWidth />
              {editingBudget ? (
                <PillButton
                  label="Remove Limit"
                  variant="secondary"
                  icon="trash"
                  fullWidth
                  onPress={() => {
                    deleteBudget(editingBudget.id);
                    setBudgetModalOpen(false);
                  }}
                />
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* New Goal Modal */}
      <Modal
        visible={goalModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setGoalModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Savings Goal</Text>
              <Pressable onPress={() => setGoalModalOpen(false)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>

            <View style={styles.iconPickerRow}>
              {GOAL_ICONS.map((ic) => (
                <Pressable
                  key={ic}
                  onPress={() => setGoalIcon(ic)}
                  style={[styles.iconChoice, goalIcon === ic && styles.iconChoiceActive]}>
                  <AppIcon name={ic} size={20} color={goalIcon === ic ? Colors.goldDark : Colors.slate} />
                </Pressable>
              ))}
            </View>

            <Text style={styles.inputLabel}>Goal name</Text>
            <TextInput
              value={goalName}
              onChangeText={setGoalName}
              placeholder="e.g. Amalfi Coast Trip"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <Text style={styles.inputLabel}>Target amount ({state.currency.symbol})</Text>
            <TextInput
              value={goalTarget}
              onChangeText={setGoalTarget}
              keyboardType="numeric"
              placeholder="200000"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <Text style={styles.inputLabel}>Already saved (optional)</Text>
            <TextInput
              value={goalSaved}
              onChangeText={setGoalSaved}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <PillButton label="Create Goal" variant="gold" onPress={saveGoal} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add Funds Modal */}
      <Modal
        visible={Boolean(contributeTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setContributeTarget(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setContributeTarget(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Funds</Text>
              <Pressable onPress={() => setContributeTarget(null)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>{contributeTarget?.name}</Text>

            <View style={styles.presetRow}>
              {['1000', '5000', '10000', '25000'].map((preset) => (
                <Pressable
                  key={preset}
                  onPress={() => setContribAmount(preset)}
                  style={[styles.presetChip, contribAmount === preset && styles.presetChipActive]}>
                  <Text
                    style={[
                      styles.presetText,
                      contribAmount === preset && styles.presetTextActive,
                    ]}>
                    +{state.currency.symbol}
                    {Number(preset).toLocaleString(state.currency.locale)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={contribAmount}
              onChangeText={setContribAmount}
              keyboardType="numeric"
              placeholder="5000"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <PillButton label="Contribute" onPress={submitContribution} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  addIconBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.md,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentText: {
    ...Typography.bodyMedium,
    fontSize: 14,
    color: Colors.slate,
  },
  segmentTextActive: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  summaryCard: {
    gap: Spacing.sm,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  summaryRight: {
    alignItems: 'flex-end',
  },
  summaryEyebrow: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  summaryHero: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  summarySub: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  summaryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryFootText: {
    ...Typography.caption,
    color: Colors.slate,
  },
  summaryFootVal: {
    ...Typography.caption,
    fontWeight: '700',
  },
  summaryFootValGold: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.goldDark,
  },
  goldPctBadge: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  goldPctText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.goldDark,
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
    padding: Spacing.md,
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  modalSub: {
    ...Typography.body,
    color: Colors.slate,
  },
  chipRow: {
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  catChipActive: {
    backgroundColor: Colors.emerald,
  },
  catChipText: {
    ...Typography.caption,
    color: Colors.charcoal,
  },
  catChipTextActive: {
    color: Colors.white,
    fontWeight: '700',
  },
  inputLabel: {
    ...Typography.caption,
    color: Colors.slate,
    marginTop: 4,
  },
  textInput: {
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
    color: Colors.charcoal,
  },
  modalBtnStack: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  iconPickerRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    justifyContent: 'space-between',
  },
  iconChoice: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoiceActive: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1.5,
    borderColor: Colors.gold,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  presetChipActive: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: Colors.emerald,
  },
  presetText: {
    ...Typography.caption,
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  presetTextActive: {
    color: Colors.emerald,
    fontWeight: '700',
  },
});
