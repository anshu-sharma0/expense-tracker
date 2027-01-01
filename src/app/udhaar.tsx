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
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import type { UdhaarDirection, UdhaarEntry } from '@/types/finance';
import { formatShortDate } from '@/utils/format';
import { triggerLightTap, triggerSuccessHaptic } from '@/utils/haptics';
import {
  getUdhaarPaidAmount,
  getUdhaarRemainingAmount,
  groupUdhaarByPerson,
} from '@/utils/indiaTools';

export default function UdhaarScreen() {
  const { state, addUdhaar, recordUdhaarRepayment, toggleSettleUdhaar, deleteUdhaar } = useMoney();

  const [modalOpen, setModalOpen] = useState(false);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [direction, setDirection] = useState<UdhaarDirection>('lent');

  // Partial repayment modal
  const [repayTarget, setRepayTarget] = useState<UdhaarEntry | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayNote, setRepayNote] = useState('');

  const groupedByPerson = useMemo(
    () => groupUdhaarByPerson(state.udhaar),
    [state.udhaar]
  );

  const totals = useMemo(() => {
    let toReceive = 0;
    let toPay = 0;
    for (const u of state.udhaar) {
      const rem = getUdhaarRemainingAmount(u);
      if (rem <= 0) continue;
      if (u.direction === 'lent') toReceive += rem;
      else toPay += rem;
    }
    return { toReceive, toPay };
  }, [state.udhaar]);

  const handleAdd = () => {
    const val = Number(amount.replace(/[^0-9.]/g, ''));
    if (!person.trim() || !Number.isFinite(val) || val <= 0) return;
    addUdhaar({
      person: person.trim(),
      amount: Math.round(val),
      direction,
      note: note.trim() || undefined,
    });
    triggerSuccessHaptic();
    setPerson('');
    setAmount('');
    setNote('');
    setModalOpen(false);
  };

  const openRepay = (entry: UdhaarEntry) => {
    const rem = getUdhaarRemainingAmount(entry);
    setRepayTarget(entry);
    setRepayAmount(String(rem));
    setRepayNote('');
  };

  const handleRecordRepayment = () => {
    if (!repayTarget) return;
    const val = Number(repayAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(val) || val <= 0) return;
    recordUdhaarRepayment(repayTarget.id, val, repayNote.trim() || undefined);
    triggerSuccessHaptic();
    setRepayTarget(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Udhaar Ledger"
        eyebrow="Person-wise · Separate"
        showBack
        rightElement={
          <Pressable
            onPress={() => {
              triggerLightTap();
              setModalOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add udhaar entry"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Strict Isolation Banner */}
        <View style={styles.isolationBanner}>
          <AppIcon name="shield" size={14} color={Colors.emerald} />
          <Text style={styles.isolationText}>
            Separate ledger — lending, borrowing & repayments never mix with personal expenses or budgets.
          </Text>
        </View>

        {/* Summary Cards */}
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

        {groupedByPerson.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="handshake"
              title="No Udhaar entries yet"
              description="Track money lent to or borrowed from friends & family with partial repayments."
              actionLabel="Add First Entry"
              onAction={() => setModalOpen(true)}
            />
          </Card>
        ) : (
          groupedByPerson.map((group) => {
            const isSettledPerson = group.pendingCount === 0;
            const netPositive = group.net >= 0;
            return (
              <Card key={group.person} rounded="lg" style={styles.personCard}>
                {/* Person Header */}
                <View style={styles.personHeader}>
                  <View
                    style={[
                      styles.avatar,
                      {
                        backgroundColor: isSettledPerson
                          ? Colors.surfaceMuted
                          : netPositive
                            ? Colors.emeraldLight
                            : Colors.terracottaLight,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.avatarText,
                        {
                          color: isSettledPerson
                            ? Colors.slate
                            : netPositive
                              ? Colors.emerald
                              : Colors.terracotta,
                        },
                      ]}>
                      {group.person.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.personInfo}>
                    <Text style={styles.personName}>{group.person}</Text>
                    <Text style={styles.personStatus}>
                      {isSettledPerson
                        ? 'All settled'
                        : netPositive
                          ? 'Owes you overall'
                          : 'You owe overall'}
                    </Text>
                  </View>

                  <AmountText
                    value={Math.abs(group.net)}
                    style={[
                      styles.personNet,
                      {
                        color: isSettledPerson
                          ? Colors.slateLight
                          : netPositive
                            ? Colors.emerald
                            : Colors.terracotta,
                      },
                    ]}
                  />
                </View>

                {/* Individual entries for this person */}
                <View style={styles.entriesWrap}>
                  {group.entries.map((u) => {
                    const paid = getUdhaarPaidAmount(u);
                    const remaining = getUdhaarRemainingAmount(u);
                    const ratio = u.amount > 0 ? paid / u.amount : 0;
                    const isLent = u.direction === 'lent';

                    return (
                      <View key={u.id} style={[styles.entryBox, u.settled && styles.entrySettled]}>
                        <View style={styles.entryTop}>
                          <View style={styles.entryMetaCol}>
                            <Text style={styles.entryTitle} numberOfLines={1}>
                              {u.note ?? (isLent ? 'Lent amount' : 'Borrowed amount')}
                            </Text>
                            <Text style={styles.entrySub}>
                              {isLent ? 'You lent' : 'You borrowed'}
                              {u.dueDate ? ` · Due ${formatShortDate(u.dueDate)}` : ''}
                            </Text>
                          </View>
                          <View style={styles.entryAmtCol}>
                            <AmountText
                              value={u.settled ? u.amount : remaining}
                              style={[
                                styles.entryAmt,
                                {
                                  color: u.settled
                                    ? Colors.slate
                                    : isLent
                                      ? Colors.emerald
                                      : Colors.terracotta,
                                },
                              ]}
                            />
                            {!u.settled && paid > 0 ? (
                              <Text style={styles.partialNote}>
                                <AmountText value={paid} compact /> paid of <AmountText value={u.amount} compact />
                              </Text>
                            ) : null}
                          </View>
                        </View>

                        {!u.settled && paid > 0 ? (
                          <ProgressBar
                            progress={ratio}
                            color={isLent ? Colors.emerald : Colors.goldDark}
                            height={6}
                          />
                        ) : null}

                        {/* Repayment history tags */}
                        {u.repayments.length > 0 ? (
                          <View style={styles.repayList}>
                            {u.repayments.slice(-2).map((rep) => (
                              <Text key={rep.id} style={styles.repayItem}>
                                • <AmountText value={rep.amount} compact /> on {formatShortDate(rep.date)}
                                {rep.note ? ` (${rep.note})` : ''}
                              </Text>
                            ))}
                          </View>
                        ) : null}

                        <View style={styles.entryActions}>
                          {!u.settled ? (
                            <Pressable
                              onPress={() => openRepay(u)}
                              style={styles.repayBtn}>
                              <AppIcon name="cash" size={14} color={Colors.white} />
                              <Text style={styles.repayBtnText}>Record Repayment</Text>
                            </Pressable>
                          ) : (
                            <Pressable
                              onPress={() => toggleSettleUdhaar(u.id)}
                              style={styles.reopenBtn}>
                              <AppIcon name="checkCircle" size={14} color={Colors.emerald} />
                              <Text style={styles.reopenBtnText}>Settled</Text>
                            </Pressable>
                          )}

                          <Pressable
                            onPress={() => {
                              triggerLightTap();
                              deleteUdhaar(u.id);
                            }}
                            hitSlop={8}>
                            <AppIcon name="trash" size={17} color={Colors.slateLight} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Add Udhaar Modal */}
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
            <PillButton label="Save Udhaar Entry" onPress={handleAdd} fullWidth />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Partial Repayment Modal */}
      <Modal
        visible={Boolean(repayTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRepayTarget(null)}>
        <Pressable style={styles.overlay} onPress={() => setRepayTarget(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Record Repayment</Text>
              <Pressable onPress={() => setRepayTarget(null)} hitSlop={8}>
                <AppIcon name="close" size={20} color={Colors.slate} />
              </Pressable>
            </View>
            {repayTarget ? (
              <>
                <Text style={styles.repayModalSub}>
                  {repayTarget.person} · Remaining{' '}
                  <AmountText
                    value={getUdhaarRemainingAmount(repayTarget)}
                    style={{ fontWeight: '700', color: Colors.charcoal }}
                  />
                </Text>

                <View style={styles.quickRepayRow}>
                  <Pressable
                    onPress={() =>
                      setRepayAmount(String(Math.round(getUdhaarRemainingAmount(repayTarget) / 2)))
                    }
                    style={styles.quickRepayChip}>
                    <Text style={styles.quickRepayText}>50%</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRepayAmount(String(getUdhaarRemainingAmount(repayTarget)))}
                    style={[styles.quickRepayChip, { backgroundColor: Colors.emeraldLight }]}>
                    <Text style={[styles.quickRepayText, { color: Colors.emerald }]}>Full Amount</Text>
                  </Pressable>
                </View>

                <TextInput
                  value={repayAmount}
                  onChangeText={setRepayAmount}
                  keyboardType="numeric"
                  placeholder={`Repayment amount (${state.currency.symbol})`}
                  placeholderTextColor={Colors.slateLight}
                  style={styles.input}
                />
                <TextInput
                  value={repayNote}
                  onChangeText={setRepayNote}
                  placeholder="Note (e.g. UPI / Cash)"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.input}
                />
                <PillButton label="Save Repayment" icon="check" onPress={handleRecordRepayment} fullWidth />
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
  isolationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  isolationText: {
    ...Typography.micro,
    color: Colors.emeraldDark,
    flex: 1,
    lineHeight: 15,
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
  personCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  personHeader: {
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
  personInfo: {
    flex: 1,
    gap: 2,
  },
  personName: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  personStatus: {
    ...Typography.micro,
    color: Colors.slate,
  },
  personNet: {
    ...Typography.subheading,
    fontSize: 17,
  },
  entriesWrap: {
    gap: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  entryBox: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  entrySettled: {
    opacity: 0.65,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  entryMetaCol: {
    flex: 1,
    gap: 2,
  },
  entryTitle: {
    ...Typography.bodyMedium,
    fontSize: 14,
    color: Colors.charcoal,
  },
  entrySub: {
    ...Typography.micro,
    color: Colors.slate,
  },
  entryAmtCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  entryAmt: {
    fontSize: 15,
    fontWeight: '700',
  },
  partialNote: {
    fontSize: 10.5,
    color: Colors.slate,
  },
  repayList: {
    gap: 2,
  },
  repayItem: {
    fontSize: 11,
    color: Colors.slate,
  },
  entryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  repayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emerald,
  },
  repayBtnText: {
    ...Typography.micro,
    color: Colors.white,
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  reopenBtnText: {
    ...Typography.micro,
    color: Colors.emerald,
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
  repayModalSub: {
    ...Typography.body,
    color: Colors.slate,
  },
  quickRepayRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  quickRepayChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRepayText: {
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
