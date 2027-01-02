import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/activity/TransactionRow';
import { CashflowBarChart } from '@/components/dashboard/CashflowBarChart';
import { CategoryDonutChart } from '@/components/dashboard/CategoryDonutChart';
import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import {
  computeAccountBreakdown,
  computePeriodSummaryStats,
} from '@/utils/dashboardMetrics';
import {
  DateRangePreset,
  isDateInRange,
  resolveDateRangePreset,
} from '@/utils/dateRanges';
import { formatShortDate, parseDateKey } from '@/utils/format';
import { triggerLightTap } from '@/utils/haptics';

const PERIODS: { key: DateRangePreset; label: string }[] = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'current_fy', label: 'FY' },
  { key: 'all_time', label: 'All Time' },
];

export default function StatsScreen() {
  const { state } = useMoney();
  const [period, setPeriod] = useState<DateRangePreset>('this_month');
  const now = useMemo(() => new Date(), []);

  const bounds = useMemo(
    () => resolveDateRangePreset(period, '', '', now),
    [period, now]
  );

  const filtered = useMemo(
    () => state.transactions.filter((tx) => isDateInRange(tx.date, bounds)),
    [state.transactions, bounds]
  );

  const daySpan = useMemo(() => {
    if (bounds.start && bounds.end) {
      const start = parseDateKey(bounds.start).getTime();
      const end = parseDateKey(bounds.end).getTime();
      return Math.max(1, Math.round((end - start) / 86400000) + 1);
    }
    if (filtered.length === 0) return 1;
    const dates = filtered.map((t) => t.date).sort();
    const start = parseDateKey(dates[0]).getTime();
    const end = parseDateKey(dates[dates.length - 1]).getTime();
    return Math.max(1, Math.round((end - start) / 86400000) + 1);
  }, [bounds, filtered]);

  const stats = useMemo(
    () => computePeriodSummaryStats(filtered, state.categories, daySpan),
    [filtered, state.categories, daySpan]
  );

  const accountRows = useMemo(
    () => computeAccountBreakdown(filtered, state.accounts),
    [filtered, state.accounts]
  );

  const biggestExpenses = useMemo(
    () =>
      filtered
        .filter((tx) => tx.type === 'expense')
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5),
    [filtered]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Analytics" eyebrow={bounds.label} showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Period Filter Pills */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => {
                  triggerLightTap();
                  setPeriod(p.key);
                }}
                style={[styles.periodPill, active && styles.periodPillActive]}>
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="barChart"
              title="No data for this period"
              description="Log entries or switch the period above to see complete charts and breakdowns."
              actionLabel="Add Entry"
              onAction={() => router.push('/quick-add')}
            />
          </Card>
        ) : (
          <>
            {/* Complete KPI Grid */}
            <View style={styles.kpiGrid}>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Income</Text>
                <AmountText value={stats.income} compact style={[styles.kpiVal, { color: Colors.emerald }]} />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Net Spend</Text>
                <AmountText value={stats.netExpense} compact style={[styles.kpiVal, { color: Colors.terracotta }]} />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Savings</Text>
                <AmountText
                  value={stats.netSavings}
                  compact
                  style={[
                    styles.kpiVal,
                    { color: stats.netSavings >= 0 ? Colors.emerald : Colors.terracotta },
                  ]}
                />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Savings Rate</Text>
                <Text style={[styles.kpiVal, { color: Colors.goldDark }]}>
                  {state.hideAmounts ? '•••%' : `${stats.savingsRate}%`}
                </Text>
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Avg / day</Text>
                <AmountText value={stats.avgDailySpend} compact style={styles.kpiVal} />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Avg / expense</Text>
                <AmountText value={stats.avgExpense} compact style={styles.kpiVal} />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Invested</Text>
                <AmountText value={stats.investments} compact style={[styles.kpiVal, { color: Colors.goldDark }]} />
              </Card>
              <Card rounded="md" style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Highest Day</Text>
                {stats.highestDay ? (
                  <>
                    <AmountText value={stats.highestDay.amount} compact style={styles.kpiVal} />
                    <Text style={styles.kpiSub}>{formatShortDate(stats.highestDay.date)}</Text>
                  </>
                ) : (
                  <Text style={styles.kpiVal}>—</Text>
                )}
              </Card>
            </View>

            {/* Full Interactive Pie / Donut Chart */}
            <CategoryDonutChart
              transactions={filtered}
              title="Category Breakdown"
              subtitle="All categories · tap a row to focus"
            />

            {/* 7-Day / 6-Month Cashflow Bar Chart */}
            <CashflowBarChart allowRangeToggle initialRange="7d" />

            {/* Need vs Want Split Card */}
            {stats.needExpense + stats.wantExpense > 0 ? (
              <Card rounded="lg" style={styles.sectionCard}>
                <View style={styles.secHeader}>
                  <Text style={styles.secTitle}>Need vs Want</Text>
                  <Text style={styles.secSub}>
                    {stats.needPct}% Need · {stats.wantPct}% Want
                  </Text>
                </View>
                <ProgressBar
                  progress={stats.needPct / 100}
                  color={Colors.emerald}
                  trackColor={Colors.goldLight}
                  height={10}
                />
                <View style={styles.splitInfoRow}>
                  <View>
                    <Text style={styles.splitTag}>Need</Text>
                    <AmountText value={stats.needExpense} compact style={[styles.splitVal, { color: Colors.emerald }]} />
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.splitTag}>Want</Text>
                    <AmountText value={stats.wantExpense} compact style={[styles.splitVal, { color: Colors.goldDark }]} />
                  </View>
                </View>
              </Card>
            ) : null}

            {/* Account-wise Breakdown */}
            {accountRows.length > 0 ? (
              <Card rounded="lg" style={styles.sectionCard}>
                <Text style={styles.secTitle}>By Account</Text>
                <View style={styles.accList}>
                  {accountRows.map(({ account, income, netExpense, txCount }) => (
                    <View key={account.id} style={styles.accRow}>
                      <View style={[styles.accIcon, { backgroundColor: `${account.accentColor}1A` }]}>
                        <AppIcon name={account.icon} size={17} color={account.accentColor} />
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={styles.accName}>{account.name}</Text>
                        <Text style={styles.accMeta}>
                          {txCount} txn{txCount === 1 ? '' : 's'}
                        </Text>
                      </View>
                      <View style={styles.accNums}>
                        {income > 0 ? (
                          <AmountText
                            value={income}
                            compact
                            signed
                            style={[styles.accAmt, { color: Colors.emerald }]}
                          />
                        ) : null}
                        {netExpense > 0 ? (
                          <AmountText
                            value={-netExpense}
                            compact
                            signed
                            style={[styles.accAmt, { color: Colors.terracotta }]}
                          />
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            {/* Top 5 Biggest Expenses */}
            {biggestExpenses.length > 0 ? (
              <Card rounded="lg" padded={false} style={styles.listCard}>
                <View style={styles.listHeaderPad}>
                  <Text style={styles.secTitle}>Biggest Expenses</Text>
                </View>
                {biggestExpenses.map((tx, idx) => (
                  <View key={tx.id}>
                    <TransactionRow
                      transaction={tx}
                      showDate
                      onPress={() => router.push('/(tabs)/activity')}
                    />
                    {idx < biggestExpenses.length - 1 ? <View style={styles.rowDivider} /> : null}
                  </View>
                ))}
              </Card>
            ) : null}

            {/* Quiet Accounting Footer */}
            {(stats.refunds > 0 || stats.transfers > 0) ? (
              <Text style={styles.footNote}>
                Refunds offset net spend (<AmountText value={stats.refunds} compact />). Self-transfers (<AmountText value={stats.transfers} compact />) are excluded from expenses & income.
              </Text>
            ) : null}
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
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.md,
  },
  periodRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  periodPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodPillActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  periodText: {
    ...Typography.micro,
    color: Colors.slate,
  },
  periodTextActive: {
    color: Colors.white,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  kpiCard: {
    width: '48.8%',
    flexGrow: 1,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    gap: 2,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kpiVal: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    fontSize: 10.5,
    color: Colors.slateLight,
  },
  sectionCard: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  secHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  secTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  secSub: {
    ...Typography.micro,
    color: Colors.slate,
  },
  splitInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  splitTag: {
    ...Typography.micro,
    color: Colors.slate,
  },
  splitVal: {
    fontSize: 16,
    fontWeight: '700',
  },
  accList: {
    gap: Spacing.xs,
  },
  accRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 6,
  },
  accIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accName: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  accMeta: {
    ...Typography.micro,
    color: Colors.slate,
  },
  accNums: {
    alignItems: 'flex-end',
    gap: 1,
  },
  accAmt: {
    ...Typography.caption,
    fontWeight: '700',
  },
  listCard: {
    overflow: 'hidden',
  },
  listHeaderPad: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: 4,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 72,
    marginRight: Spacing.md,
  },
  footNote: {
    ...Typography.micro,
    color: Colors.slateLight,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
});
