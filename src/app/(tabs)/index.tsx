import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/activity/TransactionRow';
import { BalanceHeroCard } from '@/components/dashboard/BalanceHeroCard';
import { BudgetSnapshotCard } from '@/components/dashboard/BudgetSnapshotCard';
import { CashflowBarChart } from '@/components/dashboard/CashflowBarChart';
import { CategoryDonutChart } from '@/components/dashboard/CategoryDonutChart';
import { GoalsPreviewRow } from '@/components/dashboard/GoalsPreviewRow';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { filterTransactionsInCycle } from '@/utils/budgetCycle';
import { computeMonthToDateComparison } from '@/utils/dashboardMetrics';
import { formatMonthLabel, getGreeting } from '@/utils/format';

export default function HomeScreen() {
  const {
    state,
    totalNetWorth,
    budgetCycle,
    monthIncome,
    monthExpense,
  } = useMoney();

  const now = useMemo(() => new Date(), []);
  const eyebrow = `${getGreeting()} · ${formatMonthLabel(now.getFullYear(), now.getMonth())}`;

  const isFreshStart = state.accounts.length === 0 && state.transactions.length === 0;

  const comparison = useMemo(
    () => computeMonthToDateComparison(state.transactions, now),
    [state.transactions, now]
  );

  const cycleTransactions = useMemo(
    () => filterTransactionsInCycle(state.transactions, budgetCycle),
    [state.transactions, budgetCycle]
  );

  const budgetSnapshot = useMemo(() => {
    const totalLimit = state.overallMonthlyBudget;
    const totalSpent = monthExpense;
    const remaining = totalLimit - totalSpent;
    const ratio = totalLimit > 0 ? totalSpent / totalLimit : 0;
    const daysLeft = budgetCycle.daysLeft;
    const safeDailySpend = remaining > 0 ? Math.round(remaining / daysLeft) : 0;
    return { totalLimit, totalSpent, remaining, ratio, daysLeft, safeDailySpend };
  }, [state.overallMonthlyBudget, monthExpense, budgetCycle.daysLeft]);

  const monthlySavings = monthIncome - monthExpense;
  const monthlySavingGoal = useMemo(
    () => state.goals.find((g) => g.kind === 'monthly'),
    [state.goals]
  );
  const monthlySavingTarget = monthlySavingGoal?.target ?? 0;

  const secondaryGoal = useMemo(
    () =>
      state.goals.find((g) => g.name.toLowerCase().includes('emergency')) ??
      state.goals.find((g) => g.kind === 'cumulative'),
    [state.goals]
  );

  const recentTransactions = state.transactions.slice(0, 5);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader eyebrow={eyebrow} title="Overview" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* 1. Hero Card */}
        <BalanceHeroCard
          netWorth={totalNetWorth}
          monthIncome={monthIncome}
          monthExpense={monthExpense}
          comparison={comparison}
          onPressAccounts={() => router.push('/accounts')}
        />

        {isFreshStart ? (
          <Card rounded="xl" style={styles.startCard}>
            <View style={styles.startHeader}>
              <View style={styles.startSparkle}>
                <AppIcon name="sparkle" size={18} color={Colors.goldDark} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.startTitle}>Start with a clean slate</Text>
                <Text style={styles.startSub}>12 categories are already ready for you</Text>
              </View>
            </View>

            <View style={styles.stepsList}>
              <Pressable
                onPress={() => router.push('/accounts')}
                style={({ pressed }) => [styles.stepRow, pressed && styles.stepRowPressed]}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>1</Text>
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.stepTitle}>Add an account</Text>
                  <Text style={styles.stepSub}>Bank, cash, wallet, or card</Text>
                </View>
                <AppIcon name="chevronRight" size={16} color={Colors.slateLight} />
              </Pressable>

              <View style={styles.stepDivider} />

              <Pressable
                onPress={() => router.push('/quick-add')}
                style={({ pressed }) => [styles.stepRow, pressed && styles.stepRowPressed]}>
                <View style={[styles.stepNum, styles.stepNumAccent]}>
                  <Text style={[styles.stepNumText, { color: Colors.white }]}>2</Text>
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.stepTitle}>Log your first entry</Text>
                  <Text style={styles.stepSub}>Tap + anytime for quick tracking</Text>
                </View>
                <AppIcon name="chevronRight" size={16} color={Colors.slateLight} />
              </Pressable>

              <View style={styles.stepDivider} />

              <Pressable
                onPress={() => router.push('/(tabs)/budgets')}
                style={({ pressed }) => [styles.stepRow, pressed && styles.stepRowPressed]}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>3</Text>
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.stepTitle}>Set a monthly budget</Text>
                  <Text style={styles.stepSub}>Track your safe daily allowance</Text>
                </View>
                <AppIcon name="chevronRight" size={16} color={Colors.slateLight} />
              </Pressable>
            </View>
          </Card>
        ) : (
          <>
            {/* 2. Quick Budget Snapshot */}
            <BudgetSnapshotCard
              snapshot={budgetSnapshot}
              onPress={() => router.push('/(tabs)/budgets')}
            />

            {/* 3. Full Interactive Pie / Donut Chart + Stats */}
            <View>
              <SectionHeader
                title="Analytics"
                actionLabel="Full stats"
                onAction={() => router.push('/stats')}
              />
              <CategoryDonutChart
                transactions={cycleTransactions}
                title="Cycle Breakdown"
                subtitle="Tap any row to highlight"
              />
            </View>

            {/* 4. 7-Day Cashflow Bar Chart */}
            <CashflowBarChart />

            {/* 5. Savings Goals Preview */}
            <View>
              <SectionHeader
                title="Savings Goals"
                actionLabel={state.goals.length > 0 ? 'View goals' : 'Create'}
                onAction={() => router.push({ pathname: '/(tabs)/budgets', params: { tab: 'goals' } })}
              />
              <GoalsPreviewRow
                monthlySavings={monthlySavings}
                monthlyTarget={monthlySavingTarget}
                emergencyGoal={secondaryGoal}
                onPressGoals={() =>
                  router.push({ pathname: '/(tabs)/budgets', params: { tab: 'goals' } })
                }
              />
            </View>

            {/* 6. Recent Transactions */}
            <View>
              <SectionHeader
                title="Recent Transactions"
                actionLabel={recentTransactions.length > 0 ? 'See all' : undefined}
                onAction={() => router.push('/(tabs)/activity')}
              />
              <Card rounded="lg" padded={false} style={styles.listCard}>
                {recentTransactions.length === 0 ? (
                  <EmptyState
                    icon="receipt"
                    title="No entries yet"
                    description="Your latest expenses, income, and transfers will show up here."
                    actionLabel="Add Entry"
                    onAction={() => router.push('/quick-add')}
                  />
                ) : (
                  recentTransactions.map((tx, idx) => (
                    <View key={tx.id}>
                      <TransactionRow
                        transaction={tx}
                        showDate
                        onPress={() => router.push('/(tabs)/activity')}
                      />
                      {idx < recentTransactions.length - 1 ? <View style={styles.rowDivider} /> : null}
                    </View>
                  ))
                )}
              </Card>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + Spacing.xl,
    gap: Spacing.md,
  },
  startCard: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  startHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  startSparkle: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startTitle: {
    ...Typography.heading,
    fontSize: 18,
    color: Colors.charcoal,
  },
  startSub: {
    ...Typography.caption,
    color: Colors.slate,
  },
  stepsList: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  stepRowPressed: {
    backgroundColor: Colors.surfaceMuted,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.emeraldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumAccent: {
    backgroundColor: Colors.emerald,
  },
  stepNumText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
  stepTitle: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  stepSub: {
    ...Typography.micro,
    color: Colors.slate,
  },
  stepDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 56,
  },
  listCard: {
    overflow: 'hidden',
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 72,
    marginRight: Spacing.md,
  },
});
