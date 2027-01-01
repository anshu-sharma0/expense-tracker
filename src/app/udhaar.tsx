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
import { EmptyState } from '@/components/ui/EmptyState';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { UdhaarDirection } from '@/types/finance';
import { formatShortDate } from '@/utils/format';

export default function UdhaarScreen() {
  const { state, addUdhaar, toggleSettleUdhaar, deleteUdhaar } = useMoney();

  const [modalOpen, setModalOpen] = useState(false);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [direction, setDirection] = useState<UdhaarDirection>('lent');

  const totals = useMemo(() => {
    let toReceive = 0;
    let toPay = 0;
    for (const u of state.udhaar) {
      if (u.settled) continue;
      if (u.direction === 'lent') toReceive += u.amount;
      else toPay += u.amount;
    }
    return { toReceive, toPay };
  }, [state.udhaar]);

  const activeList = state.udhaar.filter((u) => !u.settled);
  const settledList = state.udhaar.filter((u) => u.settled);

  const handleAdd = () => {
    const val = Number(amount.replace(/[^0-9.]/g, ''));
    if (!person.trim() || !Number.isFinite(val) || val <= 0) return;
    addUdhaar({
      person: person.trim(),
      amount: Math.round(val),
      direction,
      note: note.trim() || undefined,
    });
    setPerson('');
    setAmount('');
    setNote('');
    setModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Udhaar"
        eyebrow="Personal Ledger"
        showBack
        rightElement={
          <Pressable
            onPress={() => setModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add udhaar entry"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.summaryRow}>
          <Card rounded="lg" style={styles.sumCard}>
            <Text style={styles.sumLabel}>To Receive</Text>
            <AmountText value={totals.toReceive} compact style={[styles.sumVal, { color: Colors.emerald }]} />
          </Card>
          <Card rounded="lg" style={styles.sumCard}>
            <Text style={styles.sumLabel}>To Pay</Text>
            <AmountText value={totals.toPay} compact style={[styles.sumVal, { color: Colors.terracotta }]} />
          </Card>
        </View>

        {activeList.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="handshake"
              title="All settled"
              description="You have no pending lending or borrowing balances."
              actionLabel="Add Entry"
              onAction={() => setModalOpen(true)}
            />
          </Card>
        ) : (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Pending</Text>
            {activeList.map((u) => {
              const isLent = u.direction === 'lent';
              return (
                <Card key={u.id} rounded="lg" style={styles.entryCard}>
                  <View style={styles.entryTop}>
                    <View
                      style={[
                        styles.avatar,
                        { backgroundColor: isLent ? Colors.emeraldLight : Colors.terracottaLight },
                      ]}>
                      <Text
                        style={[
                          styles.avatarText,
                          { color: isLent ? Colors.emerald : Colors.terracotta },
                        ]}>
                        {u.person.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.entryBody}>
                      <Text style={styles.person}>{u.person}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {isLent ? 'Owes you' : 'You owe'}
                        {u.note ? ` · ${u.note}` : ''}
                        {u.dueDate ? ` · Due ${formatShortDate(u.dueDate)}` : ''}
                      </Text>
                    </View>
                    <AmountText
                      value={u.amount}
                      style={[
                        styles.amount,
                        { color: isLent ? Colors.emerald : Colors.terracotta },
                      ]}
                    />
                  </View>
                  <View style={styles.entryActions}>
                    <Pressable
                      onPress={() => toggleSettleUdhaar(u.id)}
                      style={styles.settleBtn}>
                      <AppIcon name="checkCircle" size={16} color={Colors.emerald} />
                      <Text style={styles.settleText}>Mark Settled</Text>
                    </Pressable>
                    <Pressable onPress={() => deleteUdhaar(u.id)} hitSlop={8}>
                      <AppIcon name="trash" size={18} color={Colors.slateLight} />
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {settledList.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Settled</Text>
            {settledList.map((u) => (
              <Card key={u.id} tone="muted" rounded="lg" style={styles.settledRow}>
                <AppIcon name="checkCircle" size={18} color={Colors.emerald} />
                <View style={styles.entryBody}>
                  <Text style={[styles.person, { color: Colors.slate }]}>{u.person}</Text>
                  <Text style={styles.meta}>{u.note ?? 'Completed'}</Text>
                </View>
                <AmountText value={u.amount} style={[styles.amount, { color: Colors.slate }]} />
              </Card>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>New Udhaar Entry</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>

            <View style={styles.dirRow}>
              <Pressable
                onPress={() => setDirection('lent')}
                style={[styles.dirBtn, direction === 'lent' && { backgroundColor: Colors.emerald }]}>
                <Text style={[styles.dirText, direction === 'lent' && { color: Colors.white }]}>
                  I Lent (Receive)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setDirection('borrowed')}
                style={[styles.dirBtn, direction === 'borrowed' && { backgroundColor: Colors.terracotta }]}>
                <Text style={[styles.dirText, direction === 'borrowed' && { color: Colors.white }]}>
                  I Borrowed (Pay)
                </Text>
              </Pressable>
            </View>

            <TextInput
              value={person}
              onChangeText={setPerson}
              placeholder="Person's name"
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
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Reason or note (optional)"
              placeholderTextColor={Colors.slateLight}
              style={styles.input}
            />
            <PillButton label="Save Entry" onPress={handleAdd} fullWidth />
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
    gap: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  sumCard: {
    flex: 1,
    padding: Spacing.md,
    gap: 4,
  },
  sumLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  sumVal: {
    fontSize: 22,
    fontWeight: '700',
  },
  section: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginLeft: 4,
  },
  entryCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
  },
  entryBody: {
    flex: 1,
    gap: 2,
  },
  person: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  meta: {
    ...Typography.caption,
    color: Colors.slate,
  },
  amount: {
    ...Typography.subheading,
  },
  entryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  settleText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
  settledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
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
  dirRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  dirBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirText: {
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
