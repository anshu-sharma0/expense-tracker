import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormInput } from '@/components/ui/FormInput';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import type { RecurringCategoryTag, RecurringFrequency, RecurringItem } from '@/types/finance';
import { addDays, formatShortDate, toDateKey } from '@/utils/format';
import { triggerLightTap, triggerSuccessHaptic } from '@/utils/haptics';
import { computeRecurringSummary, getDueReminderMeta } from '@/utils/indiaTools';

const KIND_OPTIONS: Array<{
  kind: RecurringCategoryTag;
  label: string;
  txType: 'expense' | 'income' | 'investment';
  color: string;
  tint: string;
}> = [
  { kind: 'bill', label: 'Bill', txType: 'expense', color: Colors.terracotta, tint: Colors.terracottaLight },
  { kind: 'emi', label: 'EMI', txType: 'expense', color: '#6E5A7A', tint: '#F2EEF5' },
  { kind: 'subscription', label: 'OTT / Sub', txType: 'expense', color: '#3C6E71', tint: '#E8F1F2' },
  { kind: 'sip', label: 'SIP', txType: 'investment', color: Colors.goldDark, tint: Colors.goldLight },
  { kind: 'income', label: 'Income', txType: 'income', color: Colors.emerald, tint: Colors.emeraldLight },
];

export default function RecurringScreen() {
  const {
    state,
    getCategory,
    getAccount,
    addRecurring,
    toggleRecurring,
    logRecurring,
    deleteRecurring,
  } = useMoney();

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmItem, setConfirmItem] = useState<RecurringItem | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<RecurringCategoryTag>('subscription');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  const activeKindMeta = KIND_OPTIONS.find((k) => k.kind === kind) ?? KIND_OPTIONS[0];
  const matchingCategories = useMemo(
    () => state.categories.filter((c) => c.type === activeKindMeta.txType),
    [state.categories, activeKindMeta.txType]
  );

  const effectiveAccountId = state.accounts.some((a) => a.id === selectedAccountId)
    ? selectedAccountId
    : (state.accounts[0]?.id ?? '');

  const effectiveCategoryId = matchingCategories.some((c) => c.id === selectedCategoryId)
    ? selectedCategoryId
    : (matchingCategories[0]?.id ?? '');

  const summary = useMemo(() => computeRecurringSummary(state.recurring), [state.recurring]);

  const sortedItems = useMemo(() => {
    return [...state.recurring].sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.nextDueDate.localeCompare(b.nextDueDate);
    });
  }, [state.recurring]);

  const dueSoonCount = useMemo(
    () =>
      state.recurring.filter(
        (r) => r.active && r.type !== 'income' && getDueReminderMeta(r.nextDueDate).daysDiff <= 5
      ).length,
    [state.recurring]
  );

  const handleAdd = () => {
    const val = Number(amount.replace(/[^0-9.]/g, ''));
    if (!title.trim() || !Number.isFinite(val) || val <= 0) return;
    if (!effectiveAccountId || !effectiveCategoryId) return;
    const meta = activeKindMeta;
    const investAcc = state.accounts.find(
      (a) => a.type === 'investment' && a.id !== effectiveAccountId
    );

    addRecurring({
      title: title.trim(),
      amount: Math.round(val),
      type: meta.txType,
      kind,
      categoryId: effectiveCategoryId,
      accountId: effectiveAccountId,
      toAccountId: meta.txType === 'investment' ? investAcc?.id : undefined,
      spendIntent: meta.txType === 'expense' ? (kind === 'subscription' ? 'want' : 'need') : undefined,
      frequency,
      nextDueDate: toDateKey(addDays(new Date(), frequency === 'weekly' ? 7 : 14)),
      active: true,
      autoPay: false,
    });
    triggerSuccessHaptic();
    setTitle('');
    setAmount('');
    setModalOpen(false);
  };

  const confirmMarkPaid = () => {
    if (!confirmItem) return;
    logRecurring(confirmItem.id);
    triggerSuccessHaptic();
    setConfirmItem(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Recurring"
        eyebrow="Bills, EMIs & OTT"
        showBack
        rightElement={
          <Pressable
            onPress={() => {
              triggerLightTap();
              setModalOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add recurring schedule"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Clean Monthly Subscription & Outflow Summary */}
        <Card tone="gold" rounded="xl" style={styles.summaryCard}>
          <View style={styles.sumTop}>
            <View>
              <Text style={styles.sumEyebrow}>Monthly Recurring Outflow</Text>
              <AmountText value={summary.totalOutflowMonthly} style={styles.sumHero} />
            </View>
            {dueSoonCount > 0 ? (
              <View style={styles.duePill}>
                <AppIcon name="schedule" size={12} color={Colors.terracotta} />
                <Text style={styles.duePillText}>{dueSoonCount} due soon</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.breakdownRow}>
            <View style={styles.breakTile}>
              <Text style={styles.breakLabel}>OTT & Subs ({summary.subscriptionsCount})</Text>
              <AmountText value={summary.subscriptionsMonthly} compact style={styles.breakVal} />
            </View>
            <View style={styles.breakTile}>
              <Text style={styles.breakLabel}>EMIs</Text>
              <AmountText value={summary.emisMonthly} compact style={styles.breakVal} />
            </View>
            <View style={styles.breakTile}>
              <Text style={styles.breakLabel}>Bills</Text>
              <AmountText value={summary.billsMonthly} compact style={styles.breakVal} />
            </View>
            <View style={styles.breakTile}>
              <Text style={styles.breakLabel}>SIPs</Text>
              <AmountText value={summary.sipsMonthly} compact style={[styles.breakVal, { color: Colors.emerald }]} />
            </View>
          </View>
        </Card>

        {sortedItems.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="repeat"
              title="No recurring schedules"
              description="Add Rent, Credit Card EMIs, OTT subscriptions, or SIPs for timely reminders."
              actionLabel="Add Schedule"
              onAction={() => setModalOpen(true)}
            />
          </Card>
        ) : (
          sortedItems.map((item) => {
            const cat = getCategory(item.categoryId);
            const acc = getAccount(item.accountId);
            const kindMeta = KIND_OPTIONS.find((k) => k.kind === item.kind) ?? KIND_OPTIONS[0];
            const dueMeta = getDueReminderMeta(item.nextDueDate);

            return (
              <Card key={item.id} rounded="lg" style={[styles.itemCard, !item.active && { opacity: 0.6 }]}>
                <View style={styles.itemTop}>
                  <View style={[styles.iconWrap, { backgroundColor: kindMeta.tint }]}>
                    <AppIcon name={cat?.icon ?? 'repeat'} size={20} color={kindMeta.color} />
                  </View>

                  <View style={styles.itemBody}>
                    <View style={styles.titleRow}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <View style={[styles.kindPill, { backgroundColor: kindMeta.tint }]}>
                        <Text style={[styles.kindText, { color: kindMeta.color }]}>
                          {kindMeta.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {item.frequency.charAt(0).toUpperCase() + item.frequency.slice(1)} ·{' '}
                      {acc?.name ?? 'Account'} · {formatShortDate(item.nextDueDate)}
                    </Text>

                    {item.active ? (
                      <View
                        style={[
                          styles.reminderBadge,
                          dueMeta.tone === 'overdue' && styles.reminderOverdue,
                          dueMeta.tone === 'soon' && styles.reminderSoon,
                        ]}>
                        <Text
                          style={[
                            styles.reminderText,
                            dueMeta.tone === 'overdue' && { color: Colors.terracotta },
                            dueMeta.tone === 'soon' && { color: '#9E6408' },
                          ]}>
                          {dueMeta.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <AmountText
                    value={
                      item.type === 'income'
                        ? item.amount
                        : item.type === 'investment'
                          ? item.amount
                          : -item.amount
                    }
                    signed={item.type !== 'investment'}
                    style={[
                      styles.itemAmount,
                      {
                        color:
                          item.type === 'income'
                            ? Colors.emerald
                            : item.type === 'investment'
                              ? Colors.goldDark
                              : Colors.charcoal,
                      },
                    ]}
                  />
                </View>

                <View style={styles.itemActions}>
                  <Pressable
                    onPress={() => {
                      triggerLightTap();
                      setConfirmItem(item);
                    }}
                    style={styles.paidBtn}>
                    <AppIcon name="checkCircle" size={15} color={Colors.white} />
                    <Text style={styles.paidBtnText}>
                      {item.type === 'income' ? 'Mark Received' : 'Mark as Paid'}
                    </Text>
                  </Pressable>

                  <View style={styles.rightActions}>
                    <Pressable onPress={() => toggleRecurring(item.id)} style={styles.pauseBtn}>
                      <Text style={styles.pauseText}>{item.active ? 'Pause' : 'Resume'}</Text>
                    </Pressable>
                    <Pressable onPress={() => deleteRecurring(item.id)} hitSlop={8}>
                      <AppIcon name="trash" size={18} color={Colors.slateLight} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* 1-tap Mark as Paid Confirmation Sheet */}
      <ModalSheet
        visible={Boolean(confirmItem)}
        onClose={() => setConfirmItem(null)}
        title={confirmItem?.type === 'income' ? 'Confirm Receipt' : 'Confirm Payment'}>
            {confirmItem ? (
              <>
                <Text style={styles.confirmBody}>
                  Record <Text style={{ fontWeight: '700', color: Colors.charcoal }}>{confirmItem.title}</Text>{' '}
                  for{' '}
                  <AmountText
                    value={confirmItem.amount}
                    style={{ fontWeight: '700', color: Colors.emerald }}
                  />{' '}
                  via {getAccount(confirmItem.accountId)?.name ?? 'Account'} and advance the next due date?
                </Text>
                <PillButton
                  label={confirmItem.type === 'income' ? 'Yes, Record Income' : 'Yes, Mark as Paid'}
                  icon="check"
                  onPress={confirmMarkPaid}
                  fullWidth
                />
                <PillButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setConfirmItem(null)}
                  fullWidth
                />
              </>
            ) : null}
      </ModalSheet>

      {/* Add Recurring Schedule Sheet */}
      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Schedule">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.pillScroll}>
              {KIND_OPTIONS.map((opt) => {
                const active = kind === opt.kind;
                return (
                  <Pressable
                    key={opt.kind}
                    onPress={() => {
                      setKind(opt.kind);
                      setSelectedCategoryId('');
                    }}
                    style={[styles.choiceChip, active && { backgroundColor: opt.color }]}>
                    <Text style={[styles.choiceText, active && { color: Colors.white }]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {state.accounts.length === 0 ? (
              <PillButton
                label="Add an Account First"
                variant="ghost"
                icon="plus"
                fullWidth
                onPress={() => {
                  setModalOpen(false);
                  router.push('/accounts');
                }}
              />
            ) : matchingCategories.length === 0 ? (
              <PillButton
                label={`Add an ${activeKindMeta.txType} Category First`}
                variant="ghost"
                icon="plus"
                fullWidth
                onPress={() => {
                  setModalOpen(false);
                  router.push('/categories');
                }}
              />
            ) : (
              <>
                <FormInput
                  label="Title"
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Rent, Subscription, SIP"
                  returnKeyType="next"
                />
                <FormInput
                  label="Amount"
                  prefix={state.currency.symbol}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />

                <Text style={styles.fieldLabel}>Account</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.pillScroll}>
                  {state.accounts.map((acc) => {
                    const active = effectiveAccountId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setSelectedAccountId(acc.id)}
                        style={[styles.choiceChip, active && { backgroundColor: Colors.emerald }]}>
                        <Text style={[styles.choiceText, active && { color: Colors.white }]}>
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text style={styles.fieldLabel}>Category</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.pillScroll}>
                  {matchingCategories.map((cat) => {
                    const active = effectiveCategoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setSelectedCategoryId(cat.id)}
                        style={[styles.choiceChip, active && { backgroundColor: cat.color }]}>
                        <Text style={[styles.choiceText, active && { color: Colors.white }]}>
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.pillRow}>
                  {(['weekly', 'monthly', 'yearly'] as RecurringFrequency[]).map((f) => (
                    <Pressable
                      key={f}
                      onPress={() => setFrequency(f)}
                      style={[styles.choicePill, frequency === f && { backgroundColor: Colors.emerald }]}>
                      <Text
                        style={[
                          styles.choiceText,
                          { textTransform: 'capitalize' },
                          frequency === f && { color: Colors.white },
                        ]}>
                        {f}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <PillButton label="Add Schedule" onPress={handleAdd} fullWidth />
              </>
            )}
      </ModalSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  addBtn: {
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
    gap: Spacing.sm,
  },
  summaryCard: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sumTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sumEyebrow: {
    ...Typography.micro,
    color: Colors.goldDark,
    textTransform: 'uppercase',
  },
  sumHero: {
    ...Typography.hero,
    color: Colors.charcoal,
    marginTop: 2,
  },
  duePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.terracottaLight,
    borderWidth: 1,
    borderColor: '#EBD0CB',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  duePillText: {
    ...Typography.micro,
    color: Colors.terracotta,
  },
  breakdownRow: {
    flexDirection: 'row',
    gap: 6,
  },
  breakTile: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 2,
  },
  breakLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: Colors.goldDark,
  },
  breakVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  itemCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemTitle: {
    ...Typography.subheading,
    fontSize: 15,
    color: Colors.charcoal,
  },
  kindPill: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: Radius.pill,
  },
  kindText: {
    fontSize: 10,
    fontWeight: '700',
  },
  itemMeta: {
    ...Typography.micro,
    color: Colors.slate,
  },
  reminderBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    marginTop: 2,
  },
  reminderOverdue: {
    backgroundColor: Colors.terracottaLight,
  },
  reminderSoon: {
    backgroundColor: '#FEF4DE',
  },
  reminderText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate,
  },
  itemAmount: {
    ...Typography.subheading,
    fontSize: 15,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  paidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emerald,
  },
  paidBtnText: {
    ...Typography.micro,
    color: Colors.white,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  pauseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  pauseText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.slate,
  },
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
    padding: Spacing.md,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  confirmBody: {
    ...Typography.body,
    color: Colors.slate,
    lineHeight: 22,
  },
  pillScroll: {
    gap: Spacing.xs,
  },
  choiceChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  choicePill: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  fieldLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  input: {
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.charcoal,
  },
});
