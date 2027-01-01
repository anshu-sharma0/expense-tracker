import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/activity/TransactionRow';
import { BalanceHeroCard } from '@/components/dashboard/BalanceHeroCard';
import { BudgetSnapshotCard } from '@/components/dashboard/BudgetSnapshotCard';
import { CategoryDonutChart } from '@/components/dashboard/CategoryDonutChart';
import { GoalsPreviewRow } from '@/components/dashboard/GoalsPreviewRow';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Spacing } from '@/theme/tokens';
import {
  computeCategoryDonutSlices,
  computeMonthToDateComparison,
} from '@/utils/dashboardMetrics';
import { formatMonthLabel, getGreeting } from '@/utils/format';

export default function HomeScreen() {
  const {
    state,
    totalNetWorth,
    budgetCycle,
    monthIncome,
    monthExpense,
    spentByCategory,
  } = useMoney();

  const now = useMemo(() => new Date(), []);
  const eyebrow = `${getGreeting()} · ${formatMonthLabel(now.getFullYear(), now.getMonth())}`;

  const comparison = useMemo(
    () => computeMonthToDateComparison(state.transactions, now),
    [state.transactions, now]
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

  const donutData = useMemo(
    () => computeCategoryDonutSlices(spentByCategory, state.categories, 5),
    [spentByCategory, state.categories]
  );

  const monthlySavings = monthIncome - monthExpense;
  const monthlySavingGoal = useMemo(
    () => state.goals.find((g) => g.kind === 'monthly'),
    [state.goals]
  );
  const monthlySavingTarget = monthlySavingGoal?.target ?? 10000;

  const emergencyGoal = useMemo(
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
        {/* 1. Hero Card (Soft Ivory / Emerald gradient accent + MTD Comparison + 2x2 Grid) */}
        <BalanceHeroCard
          netWorth={totalNetWorth}
          monthIncome={monthIncome}
          monthExpense={monthExpense}
          comparison={comparison}
          onPressAccounts={() => router.push('/accounts')}
        />

        {/* 2. Quick Budget Snapshot + Safe Daily Spend */}
        <BudgetSnapshotCard
          snapshot={budgetSnapshot}
          onPress={() => router.push('/(tabs)/budgets')}
        />

        {/* 3. Category Spend Donut Chart (Top 5 + Others, Share %) */}
        <CategoryDonutChart total={donutData.total} slices={donutData.slices} />

        {/* 4. Active Savings Goals Preview (Monthly Saving & Emergency Fund) */}
        <View>
          <SectionHeader
            title="Savings Goals"
            actionLabel="View goals"
            onAction={() => router.push({ pathname: '/(tabs)/budgets', params: { tab: 'goals' } })}
          />
          <GoalsPreviewRow
            monthlySavings={monthlySavings}
            monthlyTarget={monthlySavingTarget}
            emergencyGoal={emergencyGoal}
            onPressGoals={() =>
              router.push({ pathname: '/(tabs)/budgets', params: { tab: 'goals' } })
            }
          />
        </View>

        {/* 5. Recent Transactions (Last 5 entries + See all) */}
        <View>
          <SectionHeader
            title="Recent Transactions"
            actionLabel="See all"
            onAction={() => router.push('/(tabs)/activity')}
          />
          <Card rounded="lg" padded={false} style={styles.listCard}>
            {recentTransactions.map((tx, idx) => (
              <View key={tx.id}>
                <TransactionRow
                  transaction={tx}
                  showDate
                  onPress={() => router.push('/(tabs)/activity')}
                />
                {idx < recentTransactions.length - 1 ? <View style={styles.rowDivider} /> : null}
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + Spacing.xl,
    gap: Spacing.md,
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
