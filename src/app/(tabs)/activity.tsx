import { Image } from 'expo-image';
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
import {
  DateRangePreset,
  getIndianFinancialYearBounds,
  isDateInRange,
  resolveDateRangePreset,
} from '@/utils/dateRanges';
import { formatFullDateHeader, formatMonthLabel, getMonthKey } from '@/utils/format';

type ViewMode = 'list' | 'calendar';
type FilterType = 'all' | TransactionType;
type PickerSheet = null | 'account' | 'category' | 'type' | 'tag' | 'dateRange';

const TYPE_OPTIONS: Array<{ key: FilterType; label: string }> = [
  { key: 'all', label: 'All Types' },
  { key: 'expense', label: 'Expense' },
  { key: 'income', label: 'Income' },
  { key: 'transfer', label: 'Self-Transfer' },
  { key: 'investment', label: 'Investment' },
  { key: 'refund', label: 'Refund' },
];

export default function ActivityScreen() {
  const { state, getCategory, getCategoryDisplayLabel, getAccount, deleteTransaction } = useMoney();
  const now = new Date();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [accountFilter, setAccountFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [datePreset, setDatePreset] = useState<DateRangePreset>('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [openSheet, setOpenSheet] = useState<PickerSheet>(null);
  const [activeTx, setActiveTx] = useState<Transaction | null>(null);

  const currentFY = useMemo(() => getIndianFinancialYearBounds(now, 0), []);
  const prevFY = useMemo(() => getIndianFinancialYearBounds(now, -1), []);

  const dateBounds = useMemo(
    () => resolveDateRangePreset(datePreset, customStart.trim(), customEnd.trim(), now),
    [datePreset, customStart, customEnd]
  );

  const parentCategories = useMemo(
    () => state.categories.filter((c) => !c.parentId),
    [state.categories]
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>(state.savedTags);
    for (const tx of state.transactions) {
      for (const t of tx.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [state.savedTags, state.transactions]);

  const changeCalMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
    setSelectedCalDate(null);
  };

  // Transactions matching all non-date-view filters
  const baseFiltered = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/^#/, '');
    return state.transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (accountFilter && tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) {
        return false;
      }
      if (categoryFilter) {
        const txCat = tx.categoryId ? getCategory(tx.categoryId) : undefined;
        const txParentId = tx.parentCategoryId ?? txCat?.parentId;
        if (tx.categoryId !== categoryFilter && txParentId !== categoryFilter) {
          return false;
        }
      }
      if (tagFilter && !tx.tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())) {
        return false;
      }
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
  }, [
    state.transactions,
    typeFilter,
    accountFilter,
    categoryFilter,
    tagFilter,
    search,
    getCategory,
    getCategoryDisplayLabel,
    getAccount,
  ]);

  // Calendar month slice
  const calMonthKey = getMonthKey(new Date(calYear, calMonth, 1));
  const calendarMonthTransactions = useMemo(
    () => baseFiltered.filter((tx) => getMonthKey(tx.date) === calMonthKey),
    [baseFiltered, calMonthKey]
  );

  // Final visible transactions depending on viewMode
  const visibleTransactions = useMemo(() => {
    if (viewMode === 'calendar') {
      return selectedCalDate
        ? calendarMonthTransactions.filter((tx) => tx.date === selectedCalDate)
        : calendarMonthTransactions;
    }
    return baseFiltered.filter((tx) => isDateInRange(tx.date, dateBounds));
  }, [viewMode, selectedCalDate, calendarMonthTransactions, baseFiltered, dateBounds]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of visibleTransactions) {
      const existing = map.get(tx.date) ?? [];
      existing.push(tx);
      map.set(tx.date, existing);
    }
    return Array.from(map.entries()).map(([dateKey, items]) => {
      const dayNet = items.reduce((sum, tx) => sum + getCashFlowDelta(tx), 0);
      return { dateKey, items, dayNet };
    });
  }, [visibleTransactions]);

  const periodMetrics = useMemo(
    () => computePeriodMetrics(visibleTransactions, state.categories),
    [visibleTransactions, state.categories]
  );

  const hasActiveFilter =
    typeFilter !== 'all' ||
    Boolean(accountFilter) ||
    Boolean(categoryFilter) ||
    Boolean(tagFilter) ||
    datePreset !== 'this_month' ||
    Boolean(search.trim());

  const clearAllFilters = () => {
    setTypeFilter('all');
    setAccountFilter(null);
    setCategoryFilter(null);
    setTagFilter(null);
    setDatePreset('this_month');
    setCustomStart('');
    setCustomEnd('');
    setSearch('');
    setSelectedCalDate(null);
  };

  const activeCategoryLabel = activeTx ? getCategoryDisplayLabel(activeTx.categoryId) : '';
  const activeAccount = activeTx ? getAccount(activeTx.accountId) : undefined;
  const activeToAccount = activeTx ? getAccount(activeTx.toAccountId) : undefined;

  const accountChipLabel = accountFilter ? getAccount(accountFilter)?.name ?? 'Account' : 'Account';
  const categoryChipLabel = categoryFilter ? getCategory(categoryFilter)?.name ?? 'Category' : 'Category';
  const typeChipLabel =
    typeFilter === 'all' ? 'Type' : TRANSACTION_TYPE_META[typeFilter].shortLabel;
  const tagChipLabel = tagFilter ? `#${tagFilter}` : 'Tag';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        eyebrow={viewMode === 'calendar' ? formatMonthLabel(calYear, calMonth) : dateBounds.label}
        title="Activity"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Segmented Switch: List View | Calendar View */}
        <View style={styles.segmentTrack}>
          <Pressable
            onPress={() => setViewMode('list')}
            accessibilityRole="button"
            accessibilityState={{ selected: viewMode === 'list' }}
            style={[styles.segmentBtn, viewMode === 'list' && styles.segmentBtnActive]}>
            <AppIcon
              name="receipt"
              size={15}
              color={viewMode === 'list' ? Colors.emerald : Colors.slate}
            />
            <Text style={[styles.segmentText, viewMode === 'list' && styles.segmentTextActive]}>
              List View
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode('calendar')}
            accessibilityRole="button"
            accessibilityState={{ selected: viewMode === 'calendar' }}
            style={[styles.segmentBtn, viewMode === 'calendar' && styles.segmentBtnActive]}>
            <AppIcon
              name="calendar"
              size={15}
              color={viewMode === 'calendar' ? Colors.emerald : Colors.slate}
            />
            <Text style={[styles.segmentText, viewMode === 'calendar' && styles.segmentTextActive]}>
              Calendar View
            </Text>
          </Pressable>
        </View>

        {/* Search Bar */}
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

        {/* Filter Chips: Account, Category, Type, Tag, Date Range (FY) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {viewMode === 'list' ? (
            <Pressable
              onPress={() => setOpenSheet('dateRange')}
              style={[styles.filterChip, datePreset !== 'this_month' && styles.filterChipActive]}>
              <AppIcon
                name="dateRange"
                size={14}
                color={datePreset !== 'this_month' ? Colors.white : Colors.emerald}
              />
              <Text
                style={[
                  styles.filterText,
                  datePreset !== 'this_month' && styles.filterTextActive,
                ]}>
                {dateBounds.label}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setOpenSheet('type')}
            style={[styles.filterChip, typeFilter !== 'all' && styles.filterChipActive]}>
            <Text style={[styles.filterText, typeFilter !== 'all' && styles.filterTextActive]}>
              {typeChipLabel}
            </Text>
            <AppIcon
              name="chevronRight"
              size={12}
              color={typeFilter !== 'all' ? Colors.white : Colors.slateLight}
            />
          </Pressable>

          <Pressable
            onPress={() => setOpenSheet('account')}
            style={[styles.filterChip, Boolean(accountFilter) && styles.filterChipActive]}>
            <Text style={[styles.filterText, Boolean(accountFilter) && styles.filterTextActive]}>
              {accountChipLabel}
            </Text>
            <AppIcon
              name="chevronRight"
              size={12}
              color={accountFilter ? Colors.white : Colors.slateLight}
            />
          </Pressable>

          <Pressable
            onPress={() => setOpenSheet('category')}
            style={[styles.filterChip, Boolean(categoryFilter) && styles.filterChipActive]}>
            <Text style={[styles.filterText, Boolean(categoryFilter) && styles.filterTextActive]}>
              {categoryChipLabel}
            </Text>
            <AppIcon
              name="chevronRight"
              size={12}
              color={categoryFilter ? Colors.white : Colors.slateLight}
            />
          </Pressable>

          <Pressable
            onPress={() => setOpenSheet('tag')}
            style={[styles.filterChip, Boolean(tagFilter) && styles.filterChipActive]}>
            <Text style={[styles.filterText, Boolean(tagFilter) && styles.filterTextActive]}>
              {tagChipLabel}
            </Text>
            <AppIcon
              name="chevronRight"
              size={12}
              color={tagFilter ? Colors.white : Colors.slateLight}
            />
          </Pressable>

          {hasActiveFilter ? (
            <Pressable onPress={clearAllFilters} style={styles.clearChip}>
              <AppIcon name="close" size={12} color={Colors.terracotta} />
              <Text style={styles.clearChipText}>Clear</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* Calendar Grid (Calendar View only) */}
        {viewMode === 'calendar' ? (
          <MonthCalendar
            year={calYear}
            monthIndex={calMonth}
            selectedDate={selectedCalDate}
            transactions={calendarMonthTransactions}
            onSelectDate={setSelectedCalDate}
            onChangeMonth={changeCalMonth}
          />
        ) : null}

        {/* Strict Summary Strip */}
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

        {/* Daily Grouped Transactions */}
        {groupedSections.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="receipt"
              title="No matching transactions"
              description="Try adjusting your filters or date range, or tap the + button to log an entry."
              actionLabel={hasActiveFilter ? 'Reset Filters' : 'Add Entry'}
              onAction={hasActiveFilter ? clearAllFilters : () => router.push('/quick-add')}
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

      {/* Unified Filter Picker Sheet */}
      <Modal
        visible={openSheet !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenSheet(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setOpenSheet(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.sheetTitle}>
                {openSheet === 'account'
                  ? 'Filter by Account'
                  : openSheet === 'category'
                    ? 'Filter by Category'
                    : openSheet === 'type'
                      ? 'Filter by Type'
                      : openSheet === 'tag'
                        ? 'Filter by Tag'
                        : 'Date Range & Financial Year'}
              </Text>
              <Pressable onPress={() => setOpenSheet(null)} hitSlop={10}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {openSheet === 'type'
                ? TYPE_OPTIONS.map((opt) => {
                    const active = typeFilter === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setTypeFilter(opt.key);
                          setOpenSheet(null);
                        }}
                        style={[styles.optionRow, active && styles.optionRowActive]}>
                        <Text style={[styles.optionText, active && styles.optionTextActive]}>
                          {opt.label}
                        </Text>
                        {active ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                      </Pressable>
                    );
                  })
                : null}

              {openSheet === 'account' ? (
                <>
                  <Pressable
                    onPress={() => {
                      setAccountFilter(null);
                      setOpenSheet(null);
                    }}
                    style={[styles.optionRow, accountFilter === null && styles.optionRowActive]}>
                    <Text style={[styles.optionText, accountFilter === null && styles.optionTextActive]}>
                      All Accounts
                    </Text>
                    {accountFilter === null ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                  </Pressable>
                  {state.accounts.map((acc) => {
                    const active = accountFilter === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => {
                          setAccountFilter(acc.id);
                          setOpenSheet(null);
                        }}
                        style={[styles.optionRow, active && styles.optionRowActive]}>
                        <View style={styles.optionLeft}>
                          <AppIcon name={acc.icon} size={18} color={acc.accentColor} />
                          <Text style={[styles.optionText, active && styles.optionTextActive]}>
                            {acc.name}
                          </Text>
                        </View>
                        {active ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                      </Pressable>
                    );
                  })}
                </>
              ) : null}

              {openSheet === 'category' ? (
                <>
                  <Pressable
                    onPress={() => {
                      setCategoryFilter(null);
                      setOpenSheet(null);
                    }}
                    style={[styles.optionRow, categoryFilter === null && styles.optionRowActive]}>
                    <Text style={[styles.optionText, categoryFilter === null && styles.optionTextActive]}>
                      All Categories
                    </Text>
                    {categoryFilter === null ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                  </Pressable>
                  {parentCategories.map((cat) => {
                    const active = categoryFilter === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setCategoryFilter(cat.id);
                          setOpenSheet(null);
                        }}
                        style={[styles.optionRow, active && styles.optionRowActive]}>
                        <View style={styles.optionLeft}>
                          <View style={[styles.optIconBg, { backgroundColor: cat.tint }]}>
                            <AppIcon name={cat.icon} size={15} color={cat.color} />
                          </View>
                          <Text style={[styles.optionText, active && styles.optionTextActive]}>
                            {cat.name}
                          </Text>
                        </View>
                        {active ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                      </Pressable>
                    );
                  })}
                </>
              ) : null}

              {openSheet === 'tag' ? (
                <>
                  <Pressable
                    onPress={() => {
                      setTagFilter(null);
                      setOpenSheet(null);
                    }}
                    style={[styles.optionRow, tagFilter === null && styles.optionRowActive]}>
                    <Text style={[styles.optionText, tagFilter === null && styles.optionTextActive]}>
                      All Tags
                    </Text>
                    {tagFilter === null ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                  </Pressable>
                  {availableTags.map((tag) => {
                    const active = tagFilter === tag;
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => {
                          setTagFilter(tag);
                          setOpenSheet(null);
                        }}
                        style={[styles.optionRow, active && styles.optionRowActive]}>
                        <Text style={[styles.optionText, active && styles.optionTextActive]}>
                          #{tag}
                        </Text>
                        {active ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                      </Pressable>
                    );
                  })}
                </>
              ) : null}

              {openSheet === 'dateRange' ? (
                <View style={styles.dateOptions}>
                  {(
                    [
                      { key: 'this_month', title: 'This Month', sub: 'Current calendar month' },
                      { key: 'last_month', title: 'Last Month', sub: 'Previous calendar month' },
                      { key: 'last_30_days', title: 'Last 30 Days', sub: 'Rolling 30-day window' },
                      {
                        key: 'current_fy',
                        title: `${currentFY.label} (Indian FY)`,
                        sub: `${currentFY.start} to ${currentFY.end}`,
                      },
                      {
                        key: 'prev_fy',
                        title: `${prevFY.label} (Previous FY)`,
                        sub: `${prevFY.start} to ${prevFY.end}`,
                      },
                      { key: 'all_time', title: 'All Time', sub: 'Every recorded entry' },
                    ] as Array<{ key: DateRangePreset; title: string; sub: string }>
                  ).map((opt) => {
                    const active = datePreset === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setDatePreset(opt.key);
                          setOpenSheet(null);
                        }}
                        style={[styles.optionRow, active && styles.optionRowActive]}>
                        <View style={styles.flexOne}>
                          <Text style={[styles.optionText, active && styles.optionTextActive]}>
                            {opt.title}
                          </Text>
                          <Text style={styles.optionSub}>{opt.sub}</Text>
                        </View>
                        {active ? <AppIcon name="check" size={18} color={Colors.emerald} /> : null}
                      </Pressable>
                    );
                  })}

                  <View style={styles.customRangeBox}>
                    <Text style={styles.customRangeTitle}>Custom Date Range (YYYY-MM-DD)</Text>
                    <View style={styles.customInputsRow}>
                      <TextInput
                        value={customStart}
                        onChangeText={setCustomStart}
                        placeholder="2026-04-01"
                        placeholderTextColor={Colors.slateLight}
                        style={styles.dateInput}
                      />
                      <Text style={styles.rangeArrow}>→</Text>
                      <TextInput
                        value={customEnd}
                        onChangeText={setCustomEnd}
                        placeholder="2027-03-31"
                        placeholderTextColor={Colors.slateLight}
                        style={styles.dateInput}
                      />
                    </View>
                    <PillButton
                      label="Apply Custom Range"
                      fullWidth
                      onPress={() => {
                        setDatePreset('custom');
                        setOpenSheet(null);
                      }}
                    />
                  </View>
                </View>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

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

                {activeTx.receiptUri ? (
                  <Image
                    source={{ uri: activeTx.receiptUri }}
                    style={styles.receiptPreview}
                    contentFit="cover"
                  />
                ) : null}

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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.slate,
  },
  segmentTextActive: {
    color: Colors.charcoal,
    fontWeight: '700',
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
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  filterTextActive: {
    color: Colors.white,
  },
  clearChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.terracottaLight,
  },
  clearChipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.terracotta,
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
    marginTop: 4,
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
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  sheetScroll: {
    maxHeight: 380,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionRowActive: {
    backgroundColor: Colors.emeraldLight,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  optIconBg: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  optionTextActive: {
    color: Colors.emerald,
    fontWeight: '700',
  },
  optionSub: {
    ...Typography.micro,
    color: Colors.slate,
  },
  flexOne: {
    flex: 1,
  },
  dateOptions: {
    gap: 2,
  },
  customRangeBox: {
    marginTop: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  customRangeTitle: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  customInputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  dateInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: Spacing.sm,
    fontSize: 14,
    color: Colors.charcoal,
  },
  rangeArrow: {
    color: Colors.slate,
    fontWeight: '700',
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
  },
  receiptPreview: {
    width: '100%',
    height: 150,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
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
    marginTop: Spacing.xs,
  },
});
