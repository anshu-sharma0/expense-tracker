import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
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

import { MonthCalendar } from '@/components/activity/MonthCalendar';
import { TransactionRow } from '@/components/activity/TransactionRow';
import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { Transaction, TransactionType } from '@/types/finance';
import { TRANSACTION_TYPE_META, computePeriodMetrics, getCashFlowDelta } from '@/utils/accounting';
import { formatFullDateHeader, formatMonthLabel, getMonthKey } from '@/utils/format';

type FilterType = 'all' | TransactionType;

const FILTER_OPTIONS: Array<{ key: FilterType; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'expense', label: 'Expense' },
  { key: 'income', label: 'Income' },
  { key: 'transfer', label: 'Transfer' },
  { key: 'investment', label: 'Invest' },
  { key: 'refund', label: 'Refund' },
];

export default function ActivityScreen() {
  const { state, getCategoryDisplayLabel, getAccount, deleteTransaction } = useMoney();
  const now = new Date();

  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [activeTx, setActiveTx] = useState<Transaction | null>(null);

  const monthKey = getMonthKey(new Date(year, monthIndex, 1));

  const changeMonth = (delta: number) => {
    const next = new Date(year, monthIndex + delta, 1);
    setYear(next.getFullYear());
    setMonthIndex(next.getMonth());
    setSelectedDate(null);
  };

  const monthTransactions = useMemo(
    () => state.transactions.filter((tx) => getMonthKey(tx.date) === monthKey),
    [state.transactions, monthKey]
  );

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/^#/, '');
    return monthTransactions.filter((tx) => {
      if (selectedDate && tx.date !== selectedDate) return false;
      if (filter !== 'all' && tx.type !== filter) return false;
      if (query) {
        const catLabel = getCategoryDisplayLabel(tx.categoryId).toLowerCase();
        const acc = getAccount(tx.accountId)?.name.toLowerCase() ?? '';
        const tagsMatch = tx.tags.some((t) => t.toLowerCase().includes(query));
        const intentMatch = (tx.spendIntent ?? '').toLowerCase() === query;
        const matches =
          tx.title.toLowerCase().includes(query) ||
          (tx.note ?? '').toLowerCase().includes(query) ||
          catLabel.includes(query) ||
          acc.includes(query) ||
          tagsMatch ||
          intentMatch;
        if (!matches) return false;
      }
      return true;
    });
  }, [monthTransactions, selectedDate, filter, search, getCategoryDisplayLabel, getAccount]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filteredTransactions) {
      const existing = map.get(tx.date) ?? [];
      existing.push(tx);
      map.set(tx.date, existing);
    }
    return Array.from(map.entries()).map(([dateKey, items]) => {
      const dayNet = items.reduce((sum, tx) => sum + getCashFlowDelta(tx), 0);
      return { dateKey, items, dayNet };
    });
  }, [filteredTransactions]);

  const periodMetrics = useMemo(
    () => computePeriodMetrics(filteredTransactions, state.categories),
    [filteredTransactions, state.categories]
  );

  const activeCategoryLabel = activeTx ? getCategoryDisplayLabel(activeTx.categoryId) : '';
  const activeAccount = activeTx ? getAccount(activeTx.accountId) : undefined;
  const activeToAccount = activeTx ? getAccount(activeTx.toAccountId) : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        eyebrow={formatMonthLabel(year, monthIndex)}
        title="Activity"
        rightElement={
          <Pressable
            onPress={() => setShowCalendar((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showCalendar ? 'Hide calendar' : 'Show calendar'}
            style={({ pressed }) => [
              styles.calToggleBtn,
              showCalendar && styles.calToggleBtnActive,
              pressed && { opacity: 0.78 },
            ]}>
            <AppIcon
              name="calendar"
              size={20}
              color={showCalendar ? Colors.emerald : Colors.charcoal}
            />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Search bar (supports #tags, need/want, categories, merchants) */}
        <View style={styles.searchWrap}>
          <AppIcon name="search" size={18} color={Colors.slateLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search notes, #tags, need/want, categories..."
            placeholderTextColor={Colors.slateLight}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <AppIcon name="close" size={16} color={Colors.slate} />
            </Pressable>
          ) : null}
        </View>

        {/* Strict 5-Type filter pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setFilter(opt.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.filterPill, active && styles.filterPillActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Interactive Calendar */}
        {showCalendar ? (
          <MonthCalendar
            year={year}
            monthIndex={monthIndex}
            selectedDate={selectedDate}
            transactions={monthTransactions}
            onSelectDate={setSelectedDate}
            onChangeMonth={changeMonth}
          />
        ) : null}

        {/* Strict Period Summary */}
        <View style={styles.summaryRow}>
          <Card rounded="md" style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Income</Text>
            <AmountText value={periodMetrics.income} compact style={[styles.summaryVal, { color: Colors.emerald }]} />
          </Card>
          <Card rounded="md" style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Net Expense</Text>
            <AmountText value={periodMetrics.netExpense} compact style={[styles.summaryVal, { color: Colors.terracotta }]} />
          </Card>
          <Card rounded="md" style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Invested</Text>
            <AmountText value={periodMetrics.investments} compact style={[styles.summaryVal, { color: Colors.goldDark }]} />
          </Card>
        </View>

        {/* Daily grouped sections */}
        {groupedSections.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="receipt"
              title="No transactions found"
              description={
                selectedDate
                  ? 'No entries were recorded on this day. Try clearing your date filter or log one now.'
                  : 'Adjust your filters or tap the + button to log a new entry.'
              }
              actionLabel="Add Entry"
              onAction={() => router.push('/quick-add')}
            />
          </Card>
        ) : (
          groupedSections.map((section) => (
            <View key={section.dateKey} style={styles.groupBlock}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupTitle}>{formatFullDateHeader(section.dateKey)}</Text>
                <AmountText
                  value={section.dayNet}
                  signed
                  compact
                  style={[
                    styles.groupNet,
                    { color: section.dayNet > 0 ? Colors.emerald : Colors.slate },
                  ]}
                />
              </View>
              <Card rounded="lg" padded={false} style={styles.groupCard}>
                {section.items.map((tx, idx) => (
                  <View key={tx.id}>
                    <TransactionRow transaction={tx} onPress={() => setActiveTx(tx)} />
                    {idx < section.items.length - 1 ? <View style={styles.rowDivider} /> : null}
                  </View>
                ))}
              </Card>
            </View>
          ))
        )}
      </ScrollView>

      {/* Transaction Detail Modal */}
      <Modal
        visible={Boolean(activeTx)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveTx(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setActiveTx(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            {activeTx ? (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalEyebrow}>
                    {TRANSACTION_TYPE_META[activeTx.type].label}
                  </Text>
                  <Pressable onPress={() => setActiveTx(null)} hitSlop={10}>
                    <AppIcon name="close" size={20} color={Colors.slate} />
                  </Pressable>
                </View>

                <Text style={styles.modalTitle}>{activeTx.title}</Text>
                <AmountText
                  value={
                    activeTx.type === 'income' || activeTx.type === 'refund'
                      ? activeTx.amount
                      : activeTx.type === 'transfer' || activeTx.type === 'investment'
                        ? activeTx.amount
                        : -activeTx.amount
                  }
                  signed={activeTx.type !== 'transfer' && activeTx.type !== 'investment'}
                  style={[
                    styles.modalAmount,
                    {
                      color:
                        activeTx.type === 'income' || activeTx.type === 'refund'
                          ? Colors.emerald
                          : activeTx.type === 'investment'
                            ? Colors.goldDark
                            : activeTx.type === 'transfer'
                              ? '#4B6580'
                              : Colors.terracotta,
                    },
                  ]}
                />

                <Text style={styles.ruleCallout}>
                  {TRANSACTION_TYPE_META[activeTx.type].ruleHint}
                </Text>

                <View style={styles.detailTable}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Date</Text>
                    <Text style={styles.detailVal}>{formatFullDateHeader(activeTx.date)}</Text>
                  </View>
                  {activeCategoryLabel ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Category</Text>
                      <Text style={styles.detailVal}>{activeCategoryLabel}</Text>
                    </View>
                  ) : null}
                  {activeTx.spendIntent ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Intent</Text>
                      <Text style={[styles.detailVal, { textTransform: 'capitalize' }]}>
                        {activeTx.spendIntent}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Account</Text>
                    <Text style={styles.detailVal}>
                      {activeTx.type === 'transfer' || activeTx.type === 'investment'
                        ? `${activeAccount?.name ?? 'Account'} → ${activeToAccount?.name ?? 'Account'}`
                        : activeAccount?.name ?? 'Account'}
                    </Text>
                  </View>
                  {activeTx.tags.length > 0 ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Tags</Text>
                      <Text style={styles.detailVal}>
                        {activeTx.tags.map((t) => `#${t}`).join('  ')}
                      </Text>
                    </View>
                  ) : null}
                  {activeTx.note ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Note</Text>
                      <Text style={styles.detailVal}>{activeTx.note}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.modalActions}>
                  <PillButton
                    label="Delete Entry"
                    variant="danger"
                    icon="trash"
                    fullWidth
                    onPress={() => {
                      deleteTransaction(activeTx.id);
                      setActiveTx(null);
                    }}
                  />
                </View>
              </>
            ) : null}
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
  calToggleBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calToggleBtnActive: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C4DBD4',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.md,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget.min,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.charcoal,
    paddingVertical: 10,
  },
  filterRow: {
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.slate,
  },
  filterTextActive: {
    color: Colors.white,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  summaryCard: {
    flex: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '700',
  },
  groupBlock: {
    gap: Spacing.xs,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  groupTitle: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  groupNet: {
    ...Typography.caption,
    fontWeight: '700',
  },
  groupCard: {
    overflow: 'hidden',
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 72,
    marginRight: Spacing.md,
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalEyebrow: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  modalTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  modalAmount: {
    fontSize: 32,
    fontWeight: '700',
  },
  ruleCallout: {
    ...Typography.micro,
    color: Colors.slate,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    marginBottom: 4,
  },
  detailTable: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  detailKey: {
    ...Typography.caption,
    color: Colors.slate,
  },
  detailVal: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
    flexShrink: 1,
    textAlign: 'right',
  },
  modalActions: {
    marginTop: Spacing.sm,
  },
});
