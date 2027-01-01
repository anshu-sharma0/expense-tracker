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
import type { AppIconName, Budget, SavingsGoal } from '@/types/finance';
import {
  getBudgetThresholdMeta,
  getSumOfCategoryBudgets,
  shouldShowThresholdAlert,
} from '@/utils/budgetCycle';
import { formatCurrency, formatOrdinalDay } from '@/utils/format';

type Segment = 'budgets' | 'goals';

const GOAL_ICONS: AppIconName[] = ['shield', 'savings', 'travel', 'star', 'homeBill', 'goal'];
const START_DAY_PRESETS = [1, 5, 10, 15, 25];

export default function BudgetsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const {
    state,
    budgetCycle,
    monthIncome,
    monthExpense,
    spentByCategory,
    getCategory,
    setMonthStartDay,
    setOverallMonthlyBudget,
    acknowledgeBudgetAlert,
    upsertBudget,
    deleteBudget,
    addGoal,
    updateGoal,
    contributeGoal,
    deleteGoal,
  } = useMoney();

  const [segment, setSegment] = useState<Segment>(params.tab === 'goals' ? 'goals' : 'budgets');

  useEffect(() => {
    if (params.tab === 'goals') setSegment('goals');
  }, [params.tab]);

  // Month Start Date & Overall Budget Modals
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [startDayInput, setStartDayInput] = useState(String(state.monthStartDay));
  const [overallModalOpen, setOverallModalOpen] = useState(false);
  const [overallInput, setOverallInput] = useState(String(state.overallMonthlyBudget));

  // Category Budget Modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [budgetLimitInput, setBudgetLimitInput] = useState('');

  // Goal Create / Edit Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalMonthlyContrib, setGoalMonthlyContrib] = useState('10000');
  const [goalIcon, setGoalIcon] = useState<AppIconName>('star');

  // Contribute Modal
  const [contributeTarget, setContributeTarget] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState('5000');

  const expenseParents = useMemo(
    () => state.categories.filter((c) => c.type === 'expense' && !c.parentId),
    [state.categories]
  );

  const cycleTotalSavings = Math.max(0, monthIncome - monthExpense);

  const budgetRows = useMemo(() => {
    return state.budgets
      .map((budget) => {
        const category = getCategory(budget.categoryId);
        const spent = Math.max(0, spentByCategory[budget.categoryId] ?? 0);
        const exactPct = budget.limit > 0 ? (spent / budget.limit) * 100 : 0;
        const meta = getBudgetThresholdMeta(exactPct);
        const alertKey = `${budgetCycle.cycleKey}:${budget.categoryId}`;
        const acked = state.acknowledgedBudgetAlerts[alertKey];
        const showAlert = shouldShowThresholdAlert(meta.level, acked);
        return { budget, category, spent, exactPct, meta, alertKey, showAlert };
      })
      .filter((r): r is typeof r & { category: NonNullable<typeof r.category> } => Boolean(r.category))
      .sort((a, b) => b.exactPct - a.exactPct);
  }, [state.budgets, spentByCategory, getCategory, budgetCycle.cycleKey, state.acknowledgedBudgetAlerts]);

  const unacknowledgedAlerts = useMemo(
    () => budgetRows.filter((r) => r.showAlert && r.meta.level !== 'none'),
    [budgetRows]
  );

  const sumOfCategoryBudgets = useMemo(
    () => getSumOfCategoryBudgets(state.budgets),
    [state.budgets]
  );
  const overAllocatedBy = sumOfCategoryBudgets - state.overallMonthlyBudget;

  const overallRemaining = state.overallMonthlyBudget - monthExpense;
  const overallExactPct =
    state.overallMonthlyBudget > 0 ? (monthExpense / state.overallMonthlyBudget) * 100 : 0;
  const overallMeta = getBudgetThresholdMeta(overallExactPct);
  const safeDailySpend = overallRemaining > 0 ? Math.round(overallRemaining / budgetCycle.daysLeft) : 0;

  const goalTotals = useMemo(() => {
    let target = 0;
    let saved = 0;
    for (const g of state.goals) {
      target += g.target;
      saved += g.kind === 'monthly' ? cycleTotalSavings : g.saved;
    }
    return { target, saved, ratio: target > 0 ? saved / target : 0 };
  }, [state.goals, cycleTotalSavings]);

  const saveStartDay = (day: number) => {
    const safe = Math.max(1, Math.min(28, Math.round(day)));
    setMonthStartDay(safe);
    setStartDayInput(String(safe));
    setCycleModalOpen(false);
  };

  const saveOverallBudget = () => {
    const val = Number(overallInput.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(val) || val <= 0) return;
    setOverallMonthlyBudget(Math.round(val));
    setOverallModalOpen(false);
  };

  const openNewBudget = () => {
    setEditingBudget(null);
    const usedIds = new Set(state.budgets.map((b) => b.categoryId));
    const available = expenseParents.find((c) => !usedIds.has(c.id)) ?? expenseParents[0];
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

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('0');
    setGoalMonthlyContrib('10000');
    setGoalIcon('star');
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(String(goal.target));
    setGoalSaved(String(goal.saved));
    setGoalMonthlyContrib(goal.monthlyContribution ? String(goal.monthlyContribution) : '');
    setGoalIcon(goal.icon);
    setGoalModalOpen(true);
  };

  const saveGoal = () => {
    const target = Number(goalTarget.replace(/[^0-9.]/g, ''));
    const saved = Number(goalSaved.replace(/[^0-9.]/g, '')) || 0;
    const contrib = Number(goalMonthlyContrib.replace(/[^0-9.]/g, '')) || undefined;
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) return;

    if (editingGoal) {
      updateGoal(editingGoal.id, {
        name: goalName.trim(),
        target: Math.round(target),
        saved: editingGoal.kind === 'cumulative' ? Math.round(saved) : editingGoal.saved,
        monthlyContribution: contrib ? Math.round(contrib) : undefined,
        icon: goalIcon,
      });
    } else {
      addGoal({
        name: goalName.trim(),
        kind: 'cumulative',
        target: Math.round(target),
        saved: Math.round(saved),
        monthlyContribution: contrib ? Math.round(contrib) : undefined,
        icon: goalIcon,
      });
    }
    setGoalModalOpen(false);
  };

  const submitContribution = () => {
    if (!contributeTarget) return;
    const amt = Number(contribAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) return;
    contributeGoal(contributeTarget.id, Math.round(amt));
    setContributeTarget(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        eyebrow={budgetCycle.label}
        title="Budgets"
        rightElement={
          <Pressable
            onPress={segment === 'budgets' ? openNewBudget : openNewGoal}
            accessibilityRole="button"
            accessibilityLabel={segment === 'budgets' ? 'Add category budget' : 'Add savings goal'}
            style={({ pressed }) => [styles.addIconBtn, pressed && { opacity: 0.8 }]}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Clean Tab Switching: Budgets | Goals */}
        <View style={styles.segmentTrack}>
          <Pressable
            onPress={() => setSegment('budgets')}
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'budgets' }}
            style={[styles.segmentBtn, segment === 'budgets' && styles.segmentBtnActive]}>
            <Text style={[styles.segmentText, segment === 'budgets' && styles.segmentTextActive]}>
              Budgets
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSegment('goals')}
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'goals' }}
            style={[styles.segmentBtn, segment === 'goals' && styles.segmentBtnActive]}>
            <Text style={[styles.segmentText, segment === 'goals' && styles.segmentTextActive]}>
              Goals
            </Text>
          </Pressable>
        </View>

        {segment === 'budgets' ? (
          <>
            {/* Custom Month Start Date Pill */}
            <Pressable
              onPress={() => {
                setStartDayInput(String(state.monthStartDay));
                setCycleModalOpen(true);
              }}
              style={({ pressed }) => [styles.cycleBar, pressed && { opacity: 0.85 }]}>
              <View style={styles.cycleLeft}>
                <AppIcon name="calendar" size={16} color={Colors.emerald} />
                <Text style={styles.cycleText}>
                  Month starts <Text style={styles.cycleStrong}>{formatOrdinalDay(state.monthStartDay)}</Text>
                  {' · '}
                  {budgetCycle.label}
                </Text>
              </View>
              <Text style={styles.cycleChange}>Change</Text>
            </Pressable>

            {/* Overall Monthly Budget Card (Remaining + Safe Daily Spend) */}
            <Pressable
              onPress={() => {
                setOverallInput(String(state.overallMonthlyBudget));
                setOverallModalOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Edit overall monthly budget">
              <Card rounded="xl" style={styles.overallCard}>
                <View style={styles.overallTop}>
                  <View style={styles.flexOne}>
                    <Text style={styles.overallEyebrow}>Overall Monthly Budget</Text>
                    <View style={styles.overallAmounts}>
                      <AmountText value={monthExpense} style={styles.overallSpent} />
                      <Text style={styles.overallOf}>
                        / <AmountText value={state.overallMonthlyBudget} compact style={styles.overallLimit} />
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.safeBox,
                      overallRemaining < 0 && styles.safeBoxOver,
                    ]}>
                    <Text
                      style={[
                        styles.safeLabel,
                        overallRemaining < 0 && { color: Colors.terracotta },
                      ]}>
                      Safe / day
                    </Text>
                    <AmountText
                      value={safeDailySpend}
                      compact
                      style={[
                        styles.safeVal,
                        overallRemaining < 0 && { color: Colors.terracotta },
                      ]}
                    />
                  </View>
                </View>

                <ProgressBar
                  progress={Math.min(1, overallExactPct / 100)}
                  color={overallMeta.barColor}
                  height={10}
                />

                <View style={styles.overallFooter}>
                  <Text style={styles.overallFootText}>
                    {overallRemaining >= 0
                      ? `${Math.round(overallExactPct)}% used · Remaining `
                      : `${Math.round(overallExactPct)}% used · Over by `}
                    <AmountText
                      value={Math.abs(overallRemaining)}
                      compact
                      style={[
                        styles.overallFootVal,
                        { color: overallRemaining >= 0 ? Colors.emerald : Colors.terracotta },
                      ]}
                    />
                  </Text>
                  <Text style={styles.daysLeft}>{budgetCycle.daysLeft}d left</Text>
                </View>
              </Card>
            </Pressable>

            {/* Subtle warning if sum of category budgets exceeds overall budget */}
            {overAllocatedBy > 0 ? (
              <View style={styles.allocationWarning}>
                <AppIcon name="warning" size={16} color="#9E6408" />
                <Text style={styles.allocationWarningText}>
                  Category budgets total{' '}
                  {formatCurrency(sumOfCategoryBudgets, state.currency, { hide: state.hideAmounts })} —{' '}
                  {formatCurrency(overAllocatedBy, state.currency, { hide: state.hideAmounts })} above your overall budget.
                </Text>
              </View>
            ) : null}

            {/* Once-per-category/month Threshold Alerts Banner */}
            {unacknowledgedAlerts.length > 0 ? (
              <View style={styles.alertsStack}>
                {unacknowledgedAlerts.slice(0, 3).map((item) => (
                  <View
                    key={item.alertKey}
                    style={[
                      styles.alertBanner,
                      {
                        backgroundColor: item.meta.bgColor,
                        borderColor: item.meta.borderColor,
                      },
                    ]}>
                    <AppIcon name="info" size={15} color={item.meta.textColor} />
                    <Text style={[styles.alertBannerText, { color: item.meta.textColor }]}>
                      <Text style={{ fontWeight: '700' }}>{item.category.name}</Text> ·{' '}
                      {item.meta.level === 'exceeded'
                        ? `Over budget by ${formatCurrency(item.spent - item.budget.limit, state.currency, { hide: state.hideAmounts })} (${Math.round(item.exactPct)}% used)`
                        : `${item.meta.badgeLabel} (${Math.round(item.exactPct)}% used)`}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (item.meta.level !== 'none') {
                          acknowledgeBudgetAlert(item.alertKey, item.meta.level);
                        }
                      }}
                      hitSlop={8}>
                      <AppIcon name="close" size={15} color={item.meta.textColor} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Category-wise Budgets */}
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Category Budgets</Text>
              <Text style={styles.listSub}>Budget Used % · Spend Share %</Text>
            </View>

            {budgetRows.length === 0 ? (
              <Card rounded="lg">
                <EmptyState
                  icon="budgets"
                  title="No category budgets yet"
                  description="Set calm monthly limits for your key parent categories."
                  actionLabel="Add Category Budget"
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
                  totalCycleExpense={monthExpense}
                  onPress={() => openEditBudget(budget)}
                />
              ))
            )}
          </>
        ) : (
          <>
            {/* Goals Summary Banner */}
            <Card rounded="xl" style={styles.goalHeroCard}>
              <View style={styles.overallTop}>
                <View style={styles.flexOne}>
                  <Text style={styles.overallEyebrow}>Active Goals Progress</Text>
                  <AmountText value={goalTotals.saved} style={styles.overallSpent} />
                </View>
                <View style={styles.goalPctBadge}>
                  <Text style={styles.goalPctText}>
                    {Math.round(goalTotals.ratio * 100)}%
                  </Text>
                </View>
              </View>
              <ProgressBar
                progress={Math.min(1, goalTotals.ratio)}
                color={Colors.goldDark}
                trackColor={Colors.goldLight}
                height={10}
              />
              <View style={styles.overallFooter}>
                <Text style={styles.overallFootText}>
                  Across {state.goals.length} goals · {budgetCycle.label}
                </Text>
                <AmountText value={goalTotals.target} compact style={styles.overallLimit} />
              </View>
            </Card>

            {state.goals.length === 0 ? (
              <Card rounded="lg">
                <EmptyState
                  icon="goal"
                  title="Start a savings goal"
                  description="Track monthly savings or build your emergency cushion."
                  actionLabel="Create Goal"
                  onAction={openNewGoal}
                />
              </Card>
            ) : (
              state.goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  effectiveSaved={goal.kind === 'monthly' ? cycleTotalSavings : goal.saved}
                  cycle={budgetCycle}
                  onAddFunds={
                    goal.kind === 'cumulative'
                      ? () => {
                          setContribAmount('5000');
                          setContributeTarget(goal);
                        }
                      : undefined
                  }
                  onEdit={() => openEditGoal(goal)}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Month Start Date Picker Modal */}
      <Modal
        visible={cycleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCycleModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCycleModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Month Start Date</Text>
              <Pressable onPress={() => setCycleModalOpen(false)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              Align your budget cycle & monthly savings reset to your salary day (1–28).
            </Text>

            <View style={styles.presetRow}>
              {START_DAY_PRESETS.map((day) => {
                const active = state.monthStartDay === day;
                return (
                  <Pressable
                    key={day}
                    onPress={() => saveStartDay(day)}
                    style={[styles.presetChip, active && styles.presetChipActive]}>
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {formatOrdinalDay(day)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Or enter custom day (1–28)</Text>
            <TextInput
              value={startDayInput}
              onChangeText={setStartDayInput}
              keyboardType="number-pad"
              placeholder="5"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />
            <PillButton
              label="Save Start Date"
              onPress={() => {
                const parsed = parseInt(startDayInput.replace(/[^0-9]/g, ''), 10);
                if (Number.isFinite(parsed)) saveStartDay(parsed);
              }}
              fullWidth
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Overall Monthly Budget Modal */}
      <Modal
        visible={overallModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOverallModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setOverallModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Overall Monthly Budget</Text>
              <Pressable onPress={() => setOverallModalOpen(false)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>
            <Text style={styles.inputLabel}>Total monthly spending cap ({state.currency.symbol})</Text>
            <TextInput
              value={overallInput}
              onChangeText={setOverallInput}
              keyboardType="numeric"
              placeholder="50000"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />
            <PillButton label="Update Overall Budget" onPress={saveOverallBudget} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add / Edit Category Budget Modal */}
      <Modal
        visible={budgetModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBudgetModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setBudgetModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBudget ? 'Update Category Limit' : 'New Category Budget'}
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
                {expenseParents.map((cat) => {
                  const active = selectedCatId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setSelectedCatId(cat.id)}
                      style={[styles.catChip, active && styles.catChipActive]}>
                      <AppIcon name={cat.icon} size={15} color={active ? Colors.white : cat.color} />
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
                  label="Remove Budget"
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

      {/* Add / Edit Goal Modal */}
      <Modal
        visible={goalModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalModalOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setGoalModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingGoal ? 'Edit Goal' : 'New Savings Goal'}
              </Text>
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
              placeholder="e.g. Emergency Fund"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            <Text style={styles.inputLabel}>Target amount ({state.currency.symbol})</Text>
            <TextInput
              value={goalTarget}
              onChangeText={setGoalTarget}
              keyboardType="numeric"
              placeholder="100000"
              placeholderTextColor={Colors.slateLight}
              style={styles.textInput}
            />

            {!editingGoal || editingGoal.kind === 'cumulative' ? (
              <>
                <Text style={styles.inputLabel}>Currently saved ({state.currency.symbol})</Text>
                <TextInput
                  value={goalSaved}
                  onChangeText={setGoalSaved}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.textInput}
                />
                <Text style={styles.inputLabel}>Monthly contribution (for ETA date)</Text>
                <TextInput
                  value={goalMonthlyContrib}
                  onChangeText={setGoalMonthlyContrib}
                  keyboardType="numeric"
                  placeholder="10000"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.textInput}
                />
              </>
            ) : null}

            <View style={styles.modalBtnStack}>
              <PillButton
                label={editingGoal ? 'Save Changes' : 'Create Goal'}
                variant="gold"
                onPress={saveGoal}
                fullWidth
              />
              {editingGoal && editingGoal.kind === 'cumulative' ? (
                <PillButton
                  label="Delete Goal"
                  variant="secondary"
                  icon="trash"
                  fullWidth
                  onPress={() => {
                    deleteGoal(editingGoal.id);
                    setGoalModalOpen(false);
                  }}
                />
              ) : null}
            </View>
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
    paddingBottom: Spacing.xxxl + Spacing.xl,
    gap: Spacing.sm,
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
    minHeight: 42,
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
  cycleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
  },
  cycleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  cycleText: {
    ...Typography.caption,
    color: Colors.slate,
  },
  cycleStrong: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  cycleChange: {
    ...Typography.micro,
    color: Colors.emerald,
  },
  overallCard: {
    gap: Spacing.sm,
  },
  goalHeroCard: {
    gap: Spacing.sm,
    backgroundColor: '#FCFAF5',
    borderColor: '#EADDC2',
  },
  overallTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  overallEyebrow: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  overallAmounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  overallSpent: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  overallOf: {
    fontSize: 14,
    color: Colors.slate,
  },
  overallLimit: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.slate,
  },
  safeBox: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'flex-end',
    minWidth: 94,
  },
  safeBoxOver: {
    backgroundColor: Colors.terracottaLight,
    borderColor: '#EBD0CB',
  },
  safeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.emerald,
    textTransform: 'uppercase',
  },
  safeVal: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.emeraldDark,
  },
  overallFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overallFootText: {
    ...Typography.caption,
    color: Colors.slate,
  },
  overallFootVal: {
    fontWeight: '700',
  },
  daysLeft: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  allocationWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF4DE',
    borderWidth: 1,
    borderColor: '#EFD8A5',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  allocationWarningText: {
    ...Typography.micro,
    color: '#8D5A07',
    flex: 1,
    lineHeight: 16,
  },
  alertsStack: {
    gap: 6,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 9,
  },
  alertBannerText: {
    fontSize: 12,
    flex: 1,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  listTitle: {
    ...Typography.heading,
    fontSize: 17,
    color: Colors.charcoal,
  },
  listSub: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  goalPctBadge: {
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: '#EADDC2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  goalPctText: {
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
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginTop: 2,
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
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  presetChipActive: {
    backgroundColor: Colors.emerald,
  },
  presetText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  presetTextActive: {
    color: Colors.white,
  },
});
