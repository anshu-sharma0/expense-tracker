import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/activity/TransactionRow';
import { BalanceHeroCard } from '@/components/dashboard/BalanceHeroCard';
import { CashflowBarChart } from '@/components/dashboard/CashflowBarChart';
import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { formatMonthLabel, getGreeting } from '@/utils/format';

export default function HomeScreen() {
  const {
    state,
    totalNetWorth,
    monthMetrics,
    monthIncome,
    monthExpense,
    monthInvestments,
    spentByCategory,
    getCategory,
  } = useMoney();

  const now = new Date();
  const eyebrow = `${getGreeting()} · ${formatMonthLabel(now.getFullYear(), now.getMonth())}`;

  const topBudgets = useMemo(() => {
    return state.budgets
      .map((budget) => {
        const category = getCategory(budget.categoryId);
        const spent = spentByCategory[budget.categoryId] ?? 0;
        const ratio = budget.limit > 0 ? Math.max(0, spent) / budget.limit : 0;
        return { budget, category, spent, ratio };
      })
      .filter((item): item is typeof item & { category: NonNullable<typeof item.category> } => Boolean(item.category))
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, 4);
  }, [state.budgets, spentByCategory, getCategory]);

  const needWantTotal = monthMetrics.needExpense + monthMetrics.wantExpense;
  const needPct = needWantTotal > 0 ? Math.round((monthMetrics.needExpense / needWantTotal) * 100) : 0;

  const recentTransactions = state.transactions.slice(0, 5);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader eyebrow={eyebrow} title="Overview" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Primary Balance Hero (Net worth only includes accounts toggled ON; Expense is net of Refunds) */}
        <BalanceHeroCard
          netWorth={totalNetWorth}
          monthIncome={monthIncome}
          monthExpense={monthExpense}
          onPressAccounts={() => router.push('/accounts')}
        />

        {/* Investments & Need vs Want Insight Row */}
        <View style={styles.highlightRow}>
          <Pressable
            style={styles.flexOne}
            onPress={() => router.push('/accounts')}
            accessibilityRole="button">
            <Card tone="gold" rounded="lg" style={styles.highlightCard}>
              <View style={styles.highlightTop}>
                <View style={styles.goldIconWrap}>
                  <AppIcon name="trendingUp" size={16} color={Colors.goldDark} />
                </View>
                <Text style={styles.highlightBadge}>Asset</Text>
              </View>
              <Text style={styles.highlightLabel}>Invested This Month</Text>
              <AmountText value={monthInvestments} compact style={styles.highlightValue} />
            </Card>
          </Pressable>

          <Pressable
            style={styles.flexOne}
            onPress={() => router.push('/(tabs)/activity')}
            accessibilityRole="button">
            <Card rounded="lg" style={styles.highlightCard}>
              <View style={styles.highlightTop}>
                <View style={styles.emeraldIconWrap}>
                  <AppIcon name="tune" size={16} color={Colors.emerald} />
                </View>
                <Text style={styles.needPctText}>{needPct}% Need</Text>
              </View>
              <Text style={styles.highlightLabel}>Need vs Want</Text>
              <ProgressBar
                progress={needWantTotal > 0 ? monthMetrics.needExpense / needWantTotal : 0}
                color={Colors.emerald}
                trackColor={Colors.goldLight}
                height={8}
              />
            </Card>
          </Pressable>
        </View>

        {/* 7-Day Cashflow */}
        <CashflowBarChart />

        {/* Monthly Budget Pulse (rolls up sub-categories & subtracts refunds) */}
        <View>
          <SectionHeader
            title="Budget Pulse"
            subtitle="Includes sub-categories, net of refunds"
            actionLabel="All limits"
            onAction={() => router.push('/(tabs)/budgets')}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.budgetScroll}>
            {topBudgets.map(({ budget, category, spent, ratio }) => {
              const color =
                ratio >= 1 ? Colors.terracotta : ratio >= 0.8 ? Colors.gold : Colors.emerald;
              return (
                <Pressable
                  key={budget.id}
                  onPress={() => router.push('/(tabs)/budgets')}
                  style={({ pressed }) => [pressed && { opacity: 0.88 }]}>
                  <Card rounded="lg" style={styles.budgetMiniCard}>
                    <View style={styles.budgetMiniTop}>
                      <View style={[styles.budgetMiniIcon, { backgroundColor: category.tint }]}>
                        <AppIcon name={category.icon} size={17} color={category.color} />
                      </View>
                      <Text style={[styles.budgetMiniPct, { color }]}>
                        {Math.round(ratio * 100)}%
                      </Text>
                    </View>
                    <Text style={styles.budgetMiniName} numberOfLines={1}>
                      {category.name}
                    </Text>
                    <AmountText value={spent} compact style={styles.budgetMiniAmount} />
                    <View style={styles.budgetMiniBar}>
                      <ProgressBar progress={ratio} color={color} height={6} />
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Recent Activity */}
        <View>
          <SectionHeader
            title="Recent Activity"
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
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.lg,
  },
  highlightRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  highlightCard: {
    padding: Spacing.md,
    gap: 8,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  highlightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goldIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emeraldIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: Colors.emeraldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightBadge: {
    ...Typography.micro,
    color: Colors.goldDark,
  },
  needPctText: {
    ...Typography.micro,
    color: Colors.emerald,
    fontVariant: ['tabular-nums'],
  },
  highlightLabel: {
    ...Typography.caption,
    color: Colors.slate,
  },
  highlightValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  budgetScroll: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  budgetMiniCard: {
    width: 152,
    padding: Spacing.md,
    gap: 6,
  },
  budgetMiniTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  budgetMiniIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetMiniPct: {
    ...Typography.micro,
    fontVariant: ['tabular-nums'],
  },
  budgetMiniName: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  budgetMiniAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  budgetMiniBar: {
    marginTop: 4,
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
