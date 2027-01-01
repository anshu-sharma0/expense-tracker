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

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { RecurringFrequency } from '@/types/finance';
import { addDays, formatShortDate, toDateKey } from '@/utils/format';

export default function RecurringScreen() {
  const { state, getCategory, addRecurring, toggleRecurring, logRecurring, deleteRecurring } =
    useMoney();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'expense' | 'income' | 'investment'>('expense');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');

  const monthlyCommitted = useMemo(() => {
    return state.recurring
      .filter((r) => r.active && r.type === 'expense')
      .reduce((sum, r) => {
        if (r.frequency === 'monthly') return sum + r.amount;
        if (r.frequency === 'weekly') return sum + r.amount * 4;
        return sum + r.amount / 12;
      }, 0);
  }, [state.recurring]);

  const handleAdd = () => {
    const val = Number(amount.replace(/[^0-9.]/g, ''));
    if (!title.trim() || !Number.isFinite(val) || val <= 0) return;
    const cat = state.categories.find((c) => c.type === type) ?? state.categories[0];
    const bankAcc = state.accounts.find((a) => a.type === 'bank') ?? state.accounts[0];
    const investAcc = state.accounts.find((a) => a.type === 'investment');
    addRecurring({
      title: title.trim(),
      amount: Math.round(val),
      type,
      categoryId: cat.id,
      accountId: bankAcc.id,
      toAccountId: type === 'investment' ? investAcc?.id : undefined,
      spendIntent: type === 'expense' ? 'need' : undefined,
      frequency,
      nextDueDate: toDateKey(addDays(new Date(), 14)),
      active: true,
      autoPay: false,
    });
    setTitle('');
    setAmount('');
    setModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Recurring"
        eyebrow="Scheduled"
        showBack
        rightElement={
          <Pressable
            onPress={() => setModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add recurring item"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Card tone="gold" rounded="xl" style={styles.summaryCard}>
          <Text style={styles.sumEyebrow}>Estimated Monthly Bills</Text>
          <AmountText value={Math.round(monthlyCommitted)} style={styles.sumValue} />
          <Text style={styles.sumSub}>
            {state.recurring.filter((r) => r.active).length} active schedules
          </Text>
        </Card>

        {state.recurring.map((item) => {
          const cat = getCategory(item.categoryId);
          return (
            <Card key={item.id} rounded="lg" style={[styles.itemCard, !item.active && { opacity: 0.6 }]}>
              <View style={styles.itemTop}>
                <View style={[styles.iconWrap, { backgroundColor: cat?.tint ?? Colors.surfaceMuted }]}>
                  <AppIcon name={cat?.icon ?? 'repeat'} size={20} color={cat?.color ?? Colors.slate} />
                </View>
                <View style={styles.itemBody}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemMeta}>
                    {item.frequency.charAt(0).toUpperCase() + item.frequency.slice(1)} · Next{' '}
                    {formatShortDate(item.nextDueDate)}
                  </Text>
                </View>
                <AmountText
                  value={item.type === 'income' ? item.amount : item.type === 'investment' ? item.amount : -item.amount}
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
                <Pressable onPress={() => logRecurring(item.id)} style={styles.logBtn}>
                  <AppIcon name="check" size={14} color={Colors.emerald} />
                  <Text style={styles.logBtnText}>Record Now</Text>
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
        })}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>New Schedule</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>

            <View style={styles.pillRow}>
              <Pressable
                onPress={() => setType('expense')}
                style={[styles.choicePill, type === 'expense' && { backgroundColor: Colors.terracotta }]}>
                <Text style={[styles.choiceText, type === 'expense' && { color: Colors.white }]}>Bill</Text>
              </Pressable>
              <Pressable
                onPress={() => setType('income')}
                style={[styles.choicePill, type === 'income' && { backgroundColor: Colors.emerald }]}>
                <Text style={[styles.choiceText, type === 'income' && { color: Colors.white }]}>Income</Text>
              </Pressable>
              <Pressable
                onPress={() => setType('investment')}
                style={[styles.choicePill, type === 'investment' && { backgroundColor: Colors.goldDark }]}>
                <Text style={[styles.choiceText, type === 'investment' && { color: Colors.white }]}>SIP</Text>
              </Pressable>
            </View>

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title (e.g. Cloud Storage)"
              placeholderTextColor={Colors.slateLight}
              style={styles.input}
            />
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder={`Amount (${state.currency.symbol})`}
              placeholderTextColor={Colors.slateLight}
              style={styles.input}
            />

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
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  summaryCard: {
    padding: Spacing.xl,
    gap: 4,
    marginBottom: Spacing.xs,
  },
  sumEyebrow: {
    ...Typography.micro,
    color: Colors.goldDark,
    textTransform: 'uppercase',
  },
  sumValue: {
    ...Typography.hero,
    color: Colors.charcoal,
  },
  sumSub: {
    ...Typography.caption,
    color: Colors.goldDark,
  },
  itemCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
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
    gap: 2,
  },
  itemTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  itemMeta: {
    ...Typography.caption,
    color: Colors.slate,
  },
  itemAmount: {
    ...Typography.subheading,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  logBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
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
