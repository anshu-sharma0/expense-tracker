import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { PillButton } from '@/components/ui/PillButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { Account, AccountType, AppIconName } from '@/types/finance';
import { computeCreditUtilization } from '@/utils/accounting';
import { formatOrdinalDay } from '@/utils/format';

const ACCOUNT_TYPES: Array<{ type: AccountType; label: string; icon: AppIconName; color: string }> = [
  { type: 'bank', label: 'Bank', icon: 'bank', color: Colors.emerald },
  { type: 'cash', label: 'Cash', icon: 'cash', color: Colors.goldDark },
  { type: 'credit', label: 'Credit', icon: 'card', color: Colors.terracotta },
  { type: 'wallet', label: 'Wallet', icon: 'wallet', color: '#3C6E71' },
  { type: 'investment', label: 'Invest', icon: 'trendingUp', color: Colors.goldDark },
];

export default function AccountsScreen() {
  const {
    state,
    totalNetWorth,
    addAccount,
    updateAccount,
    toggleAccountInTotal,
    deleteAccount,
  } = useMoney();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [balanceInput, setBalanceInput] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [creditLimitInput, setCreditLimitInput] = useState('');
  const [billingDateInput, setBillingDateInput] = useState('');
  const [dueDateInput, setDueDateInput] = useState('');

  const totals = useMemo(() => {
    let assets = 0;
    let liabilities = 0;
    let excludedCount = 0;
    for (const acc of state.accounts) {
      if (!acc.includeInTotalBalance) {
        excludedCount += 1;
        continue;
      }
      if (acc.balance >= 0) assets += acc.balance;
      else liabilities += Math.abs(acc.balance);
    }
    return { assets, liabilities, excludedCount };
  }, [state.accounts]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setInstitution('');
    setBalanceInput('');
    setType('bank');
    setIncludeInTotal(true);
    setCreditLimitInput('');
    setBillingDateInput('18');
    setDueDateInput('5');
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setInstitution(acc.institution);
    setBalanceInput(String(Math.abs(acc.balance)));
    setType(acc.type);
    setIncludeInTotal(acc.includeInTotalBalance);
    setCreditLimitInput(acc.creditLimit ? String(acc.creditLimit) : '');
    setBillingDateInput(acc.billingDate ? String(acc.billingDate) : '');
    setDueDateInput(acc.dueDate ? String(acc.dueDate) : '');
    setModalOpen(true);
  };

  const clampDay = (val: string): number | undefined => {
    const n = parseInt(val.replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(n) || n < 1 || n > 31) return undefined;
    return n;
  };

  const handleSave = () => {
    const parsedBal = Number(balanceInput.replace(/[^0-9.-]/g, ''));
    if (!name.trim() || !Number.isFinite(parsedBal)) return;
    const meta = ACCOUNT_TYPES.find((t) => t.type === type) ?? ACCOUNT_TYPES[0];
    const signedBalance = type === 'credit' ? -Math.abs(parsedBal) : parsedBal;
    const parsedLimit = Number(creditLimitInput.replace(/[^0-9.]/g, ''));

    const payload = {
      name: name.trim(),
      institution: institution.trim() || meta.label,
      type,
      balance: signedBalance,
      includeInTotalBalance: includeInTotal,
      creditLimit: type === 'credit' && parsedLimit > 0 ? Math.round(parsedLimit) : undefined,
      billingDate: type === 'credit' ? clampDay(billingDateInput) : undefined,
      dueDate: type === 'credit' ? clampDay(dueDateInput) : undefined,
      icon: meta.icon,
      accentColor: meta.color,
    };

    if (editing) {
      updateAccount(editing.id, payload);
    } else {
      addAccount(payload);
    }
    setModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Accounts"
        eyebrow="Wallets & Assets"
        showBack
        rightElement={
          <Pressable
            onPress={openCreate}
            accessibilityRole="button"
            accessibilityLabel="Add account"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Card tone="emerald" rounded="xl" style={styles.heroCard}>
          <Text style={styles.heroLabel}>Included Total Balance</Text>
          <AmountText value={totalNetWorth} style={styles.heroValue} />
          {totals.excludedCount > 0 ? (
            <Text style={styles.excludedHint}>
              {totals.excludedCount} account{totals.excludedCount > 1 ? 's' : ''} excluded from total
            </Text>
          ) : null}
          <View style={styles.heroStats}>
            <View>
              <Text style={styles.statLabel}>Assets</Text>
              <AmountText value={totals.assets} compact style={styles.statVal} />
            </View>
            <View>
              <Text style={styles.statLabel}>Card Dues</Text>
              <AmountText value={totals.liabilities} compact style={[styles.statVal, { color: '#FFD4CC' }]} />
            </View>
          </View>
        </Card>

        {state.accounts.map((acc) => {
          const utilization = computeCreditUtilization(acc);
          return (
            <Card
              key={acc.id}
              rounded="lg"
              style={[styles.accCard, !acc.includeInTotalBalance && styles.accExcluded]}>
              <View style={styles.accTop}>
                <View style={[styles.iconWrap, { backgroundColor: `${acc.accentColor}1A` }]}>
                  <AppIcon name={acc.icon} size={22} color={acc.accentColor} />
                </View>
                <View style={styles.accBody}>
                  <View style={styles.nameRow}>
                    <Text style={styles.accName} numberOfLines={1}>
                      {acc.name}
                    </Text>
                    {!acc.includeInTotalBalance ? (
                      <View style={styles.excludedBadge}>
                        <Text style={styles.excludedBadgeText}>Hidden from total</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.accMeta} numberOfLines={1}>
                    {acc.institution}
                    {acc.lastFour ? ` · ••${acc.lastFour}` : ''}
                  </Text>
                </View>
                <AmountText
                  value={acc.balance}
                  style={[styles.accBal, acc.balance < 0 && { color: Colors.terracotta }]}
                />
              </View>

              {utilization ? (
                <View style={styles.creditBlock}>
                  <View style={styles.creditMetaRow}>
                    <Text style={styles.creditText}>
                      Limit <AmountText value={utilization.limit} compact style={styles.creditBold} />
                    </Text>
                    <Text style={styles.creditText}>
                      {Math.round(utilization.ratio * 100)}% used
                    </Text>
                  </View>
                  <ProgressBar
                    progress={utilization.ratio}
                    color={utilization.ratio > 0.7 ? Colors.terracotta : Colors.gold}
                    height={6}
                  />
                  <View style={styles.creditMetaRow}>
                    <Text style={styles.creditDate}>
                      Billing: {acc.billingDate ? formatOrdinalDay(acc.billingDate) : '—'}
                    </Text>
                    <Text style={styles.creditDate}>
                      Due: {acc.dueDate ? formatOrdinalDay(acc.dueDate) : '—'}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.accFooter}>
                <View style={styles.toggleRow}>
                  <Switch
                    value={acc.includeInTotalBalance}
                    onValueChange={() => toggleAccountInTotal(acc.id)}
                    trackColor={{ false: Colors.borderStrong, true: '#9DC6BC' }}
                    thumbColor={acc.includeInTotalBalance ? Colors.emerald : Colors.surface}
                  />
                  <Text style={styles.toggleLabel}>Include in total</Text>
                </View>

                <View style={styles.footerBtns}>
                  <Pressable onPress={() => openEdit(acc)} style={styles.editBtn} hitSlop={6}>
                    <AppIcon name="edit" size={16} color={Colors.emerald} />
                    <Text style={styles.editBtnText}>Edit</Text>
                  </Pressable>
                </View>
              </View>
            </Card>
          );
        })}
      </ScrollView>

      {/* Add / Edit Account Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.sheetContent}>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>{editing ? 'Edit Account' : 'Add Account'}</Text>
                  <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                    <AppIcon name="close" size={20} color={Colors.slate} />
                  </Pressable>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
                  {ACCOUNT_TYPES.map((t) => {
                    const active = type === t.type;
                    return (
                      <Pressable
                        key={t.type}
                        onPress={() => setType(t.type)}
                        style={[styles.typeChip, active && styles.typeChipActive]}>
                        <AppIcon name={t.icon} size={15} color={active ? Colors.white : t.color} />
                        <Text style={[styles.typeChipText, active && { color: Colors.white }]}>
                          {t.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text style={styles.fieldLabel}>Account name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Bank Savings"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Institution / subtitle</Text>
                <TextInput
                  value={institution}
                  onChangeText={setInstitution}
                  placeholder="e.g. UPI Lite / Paytm"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>
                  {type === 'credit' ? 'Current outstanding dues' : 'Current balance'} ({state.currency.symbol})
                </Text>
                <TextInput
                  value={balanceInput}
                  onChangeText={setBalanceInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.slateLight}
                  style={styles.input}
                />

                {type === 'credit' ? (
                  <>
                    <Text style={styles.fieldLabel}>Credit limit ({state.currency.symbol})</Text>
                    <TextInput
                      value={creditLimitInput}
                      onChangeText={setCreditLimitInput}
                      keyboardType="numeric"
                      placeholder="250000"
                      placeholderTextColor={Colors.slateLight}
                      style={styles.input}
                    />
                    <View style={styles.twoCol}>
                      <View style={styles.col}>
                        <Text style={styles.fieldLabel}>Billing date (1–31)</Text>
                        <TextInput
                          value={billingDateInput}
                          onChangeText={setBillingDateInput}
                          keyboardType="number-pad"
                          placeholder="18"
                          placeholderTextColor={Colors.slateLight}
                          style={styles.input}
                        />
                      </View>
                      <View style={styles.col}>
                        <Text style={styles.fieldLabel}>Due date (1–31)</Text>
                        <TextInput
                          value={dueDateInput}
                          onChangeText={setDueDateInput}
                          keyboardType="number-pad"
                          placeholder="5"
                          placeholderTextColor={Colors.slateLight}
                          style={styles.input}
                        />
                      </View>
                    </View>
                  </>
                ) : null}

                <View style={styles.switchCard}>
                  <Text style={styles.switchTitle}>Include in Total Balance</Text>
                  <Switch
                    value={includeInTotal}
                    onValueChange={setIncludeInTotal}
                    trackColor={{ false: Colors.borderStrong, true: '#9DC6BC' }}
                    thumbColor={includeInTotal ? Colors.emerald : Colors.surface}
                  />
                </View>

                <PillButton
                  label={editing ? 'Save Changes' : 'Create Account'}
                  onPress={handleSave}
                  fullWidth
                />

                {editing && state.accounts.length > 1 ? (
                  <PillButton
                    label="Delete Account"
                    variant="secondary"
                    icon="trash"
                    fullWidth
                    onPress={() => {
                      deleteAccount(editing.id);
                      setModalOpen(false);
                    }}
                  />
                ) : null}
              </View>
            </ScrollView>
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
  heroCard: {
    padding: Spacing.xl,
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  heroLabel: {
    ...Typography.caption,
    color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase',
  },
  heroValue: {
    ...Typography.hero,
    color: Colors.white,
  },
  excludedHint: {
    ...Typography.micro,
    color: '#F3DFB4',
  },
  heroStats: {
    flexDirection: 'row',
    gap: Spacing.xxl,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  statLabel: {
    ...Typography.micro,
    color: 'rgba(255,255,255,0.7)',
  },
  statVal: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.white,
    marginTop: 2,
  },
  accCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  accExcluded: {
    opacity: 0.72,
    borderStyle: 'dashed',
  },
  accTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  accName: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  excludedBadge: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  excludedBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
  },
  accMeta: {
    ...Typography.caption,
    color: Colors.slate,
  },
  accBal: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  creditBlock: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  creditMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  creditText: {
    ...Typography.micro,
    color: Colors.slate,
  },
  creditBold: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  creditDate: {
    ...Typography.micro,
    color: Colors.slate,
  },
  accFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  toggleLabel: {
    ...Typography.caption,
    color: Colors.slate,
  },
  footerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  editBtnText: {
    ...Typography.caption,
    fontWeight: '700',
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
    maxHeight: '88%',
  },
  sheetContent: {
    gap: Spacing.xs,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  typeRow: {
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  typeChipActive: {
    backgroundColor: Colors.emerald,
  },
  typeChipText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  fieldLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginTop: 6,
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
  twoCol: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  col: {
    flex: 1,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    marginVertical: 6,
  },
  switchTitle: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
});
