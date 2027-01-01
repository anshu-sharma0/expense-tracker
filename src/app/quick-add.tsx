import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { PillButton } from '@/components/ui/PillButton';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { SpendIntent, TransactionType } from '@/types/finance';
import { TRANSACTION_TYPE_META, normalizeTag } from '@/utils/accounting';
import { addDays, toDateKey } from '@/utils/format';

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const;
const QUICK_AMOUNTS = [100, 500, 1000, 2500];
const TYPES_ORDER: TransactionType[] = ['expense', 'income', 'transfer', 'investment', 'refund'];

function getTypeAccent(type: TransactionType): string {
  switch (type) {
    case 'income':
      return Colors.emerald;
    case 'expense':
      return Colors.terracotta;
    case 'transfer':
      return '#4B6580';
    case 'investment':
      return Colors.goldDark;
    case 'refund':
      return '#2F6F62';
  }
}

export default function QuickAddModal() {
  const { state, addTransaction, getSubCategories, addSavedTag } = useMoney();

  const defaultExpenseParent =
    state.categories.find((c) => c.type === 'expense' && !c.parentId)?.id ?? '';
  const defaultBankId =
    state.accounts.find((a) => a.type === 'bank')?.id ?? state.accounts[0]?.id ?? '';
  const defaultCreditOrOtherId =
    state.accounts.find((a) => a.type === 'credit')?.id ??
    state.accounts.find((a) => a.id !== defaultBankId)?.id ??
    defaultBankId;
  const defaultInvestId =
    state.accounts.find((a) => a.type === 'investment')?.id ?? defaultCreditOrOtherId;

  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('0');
  const [selectedParentId, setSelectedParentId] = useState<string>(defaultExpenseParent);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string>(defaultBankId);
  const [toAccountId, setToAccountId] = useState<string>(defaultCreditOrOtherId);
  const [spendIntent, setSpendIntent] = useState<SpendIntent>('need');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [note, setNote] = useState('');
  const [dayOffset, setDayOffset] = useState<0 | -1>(0);

  const categoryKind =
    type === 'income' ? 'income' : type === 'investment' ? 'investment' : 'expense';

  const parentCategories = useMemo(
    () => state.categories.filter((c) => c.type === categoryKind && !c.parentId),
    [state.categories, categoryKind]
  );

  const subCategories = useMemo(
    () => (selectedParentId ? getSubCategories(selectedParentId) : []),
    [selectedParentId, getSubCategories]
  );

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setSelectedSubId(null);
    const nextKind =
      next === 'income' ? 'income' : next === 'investment' ? 'investment' : 'expense';
    const firstParent = state.categories.find((c) => c.type === nextKind && !c.parentId);
    if (firstParent) setSelectedParentId(firstParent.id);

    if (next === 'investment') {
      setToAccountId(defaultInvestId);
    } else if (next === 'transfer') {
      setToAccountId(defaultCreditOrOtherId);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = normalizeTag(customTagInput);
    if (!clean) return;
    addSavedTag(clean);
    setSelectedTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setCustomTagInput('');
  };

  const handleKeyPress = (key: (typeof KEYPAD)[number]) => {
    if (key === 'del') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '.') {
      setAmountStr((prev) => (prev.includes('.') ? prev : `${prev}.`));
      return;
    }
    setAmountStr((prev) => {
      if (prev === '0') return key;
      if (prev.includes('.') && prev.split('.')[1].length >= 2) return prev;
      if (prev.length >= 9) return prev;
      return `${prev}${key}`;
    });
  };

  const numericAmount = Number(amountStr);
  const needsToAccount = type === 'transfer' || type === 'investment';
  const canSave =
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    Boolean(accountId) &&
    (!needsToAccount || (Boolean(toAccountId) && toAccountId !== accountId));

  const saveEntry = () => {
    if (!canSave) return;
    const effectiveCategoryId =
      type === 'transfer' ? undefined : selectedSubId ?? selectedParentId;
    const cat = state.categories.find((c) => c.id === effectiveCategoryId);

    const fallbackTitle =
      type === 'transfer'
        ? 'Self-Transfer'
        : type === 'investment'
          ? cat?.name ?? 'Investment Move'
          : type === 'refund'
            ? `${cat?.name ?? 'Expense'} Refund`
            : cat?.name ?? TRANSACTION_TYPE_META[type].label;

    addTransaction({
      type,
      amount: Math.round(numericAmount * 100) / 100,
      categoryId: effectiveCategoryId,
      parentCategoryId: selectedSubId ? selectedParentId : undefined,
      accountId,
      toAccountId: needsToAccount ? toAccountId : undefined,
      spendIntent: type === 'expense' || type === 'refund' ? spendIntent : undefined,
      tags: selectedTags,
      title: note.trim() ? note.trim() : fallbackTitle,
      note: note.trim() ? note.trim() : undefined,
      date: toDateKey(addDays(new Date(), dayOffset)),
    });
    router.back();
  };

  const accentColor = getTypeAccent(type);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.handleWrap}>
        <View style={styles.handle} />
      </View>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Quick Entry</Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close quick entry"
          hitSlop={8}
          style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}>
          <AppIcon name="close" size={20} color={Colors.charcoal} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* 5 Accounting Type Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeScroll}>
          {TYPES_ORDER.map((t) => {
            const active = type === t;
            const c = getTypeAccent(t);
            return (
              <Pressable
                key={t}
                onPress={() => handleTypeChange(t)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.typeBtn, active && { backgroundColor: c, borderColor: c }]}>
                <Text style={[styles.typeText, active && { color: Colors.white }]}>
                  {TRANSACTION_TYPE_META[t].shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Strict Accounting Rule Hint */}
        <View style={styles.ruleHintBar}>
          <AppIcon name="info" size={14} color={accentColor} />
          <Text style={[styles.ruleHintText, { color: accentColor }]} numberOfLines={2}>
            {TRANSACTION_TYPE_META[type].ruleHint}
          </Text>
        </View>

        {/* Amount Display */}
        <View style={styles.amountDisplay}>
          <Text style={[styles.currencySign, { color: accentColor }]}>{state.currency.symbol}</Text>
          <Text style={styles.amountValue} numberOfLines={1} adjustsFontSizeToFit>
            {amountStr}
          </Text>
        </View>

        {/* One-tap Preset Chips */}
        <View style={styles.presetRow}>
          {QUICK_AMOUNTS.map((val) => (
            <Pressable
              key={val}
              onPress={() => setAmountStr(String(val))}
              style={({ pressed }) => [styles.presetChip, pressed && { opacity: 0.72 }]}>
              <Text style={styles.presetText}>
                {state.currency.symbol}
                {val.toLocaleString(state.currency.locale)}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Parent -> Sub-Category Hierarchy (not used for Self-Transfer) */}
        {type !== 'transfer' ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {type === 'investment' ? 'Asset Class' : 'Category'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipScroll}>
              {parentCategories.map((cat) => {
                const active = selectedParentId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      setSelectedParentId(cat.id);
                      setSelectedSubId(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.catChip,
                      active && { backgroundColor: cat.color, borderColor: cat.color },
                    ]}>
                    <AppIcon name={cat.icon} size={15} color={active ? Colors.white : cat.color} />
                    <Text style={[styles.catChipLabel, active && { color: Colors.white }]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {subCategories.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipScroll}>
                <Pressable
                  onPress={() => setSelectedSubId(null)}
                  style={[styles.subChip, selectedSubId === null && styles.subChipActive]}>
                  <Text style={[styles.subChipText, selectedSubId === null && styles.subChipTextActive]}>
                    General
                  </Text>
                </Pressable>
                {subCategories.map((sub) => {
                  const active = selectedSubId === sub.id;
                  return (
                    <Pressable
                      key={sub.id}
                      onPress={() => setSelectedSubId(sub.id)}
                      style={[styles.subChip, active && styles.subChipActive]}>
                      <Text style={[styles.subChipText, active && styles.subChipTextActive]}>
                        {sub.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        {/* Separate Need vs Want Toggle (never a category!) */}
        {type === 'expense' || type === 'refund' ? (
          <View style={styles.needWantRow}>
            <Text style={styles.sectionLabel}>Intent</Text>
            <View style={styles.intentTrack}>
              <Pressable
                onPress={() => setSpendIntent('need')}
                style={[styles.intentBtn, spendIntent === 'need' && styles.intentNeedActive]}>
                <Text
                  style={[styles.intentText, spendIntent === 'need' && styles.intentTextActive]}>
                  Need
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSpendIntent('want')}
                style={[styles.intentBtn, spendIntent === 'want' && styles.intentWantActive]}>
                <Text
                  style={[styles.intentText, spendIntent === 'want' && styles.intentTextActive]}>
                  Want
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Source & Destination Account Pickers */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {needsToAccount ? 'From Account' : type === 'income' || type === 'refund' ? 'To Account' : 'Account'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}>
            {state.accounts.map((acc) => {
              const active = accountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(acc.id)}
                  style={[styles.accountChip, active && styles.accountChipActive]}>
                  <Text style={[styles.accountChipText, active && { color: Colors.white }]}>
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setDayOffset((d) => (d === 0 ? -1 : 0))}
              style={styles.dateChip}>
              <AppIcon name="calendar" size={14} color={Colors.emerald} />
              <Text style={styles.dateChipText}>{dayOffset === 0 ? 'Today' : 'Yesterday'}</Text>
            </Pressable>
          </ScrollView>
        </View>

        {needsToAccount ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {type === 'investment' ? 'Investment Account' : 'To Account'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipScroll}>
              {state.accounts
                .filter((acc) => acc.id !== accountId)
                .map((acc) => {
                  const active = toAccountId === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setToAccountId(acc.id)}
                      style={[
                        styles.accountChip,
                        active && { backgroundColor: accentColor, borderColor: accentColor },
                      ]}>
                      <Text style={[styles.accountChipText, active && { color: Colors.white }]}>
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
            </ScrollView>
          </View>
        ) : null}

        {/* Custom Tags */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Tags</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}>
            {state.savedTags.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleTag(tag)}
                  style={[styles.tagChip, active && styles.tagChipActive]}>
                  <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                    #{tag}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.tagInputRow}>
            <TextInput
              value={customTagInput}
              onChangeText={setCustomTagInput}
              placeholder="Add custom tag (e.g. #GoaTrip)"
              placeholderTextColor={Colors.slateLight}
              style={styles.tagInput}
              onSubmitEditing={handleAddCustomTag}
              returnKeyType="done"
            />
            <Pressable onPress={handleAddCustomTag} style={styles.tagAddBtn}>
              <Text style={styles.tagAddBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>

        {/* Note */}
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Title or note (optional)"
          placeholderTextColor={Colors.slateLight}
          style={styles.noteInput}
        />

        {/* Custom Thumb-Friendly Keypad */}
        <View style={styles.keypad}>
          {KEYPAD.map((k) => (
            <Pressable
              key={k}
              onPress={() => handleKeyPress(k)}
              accessibilityRole="button"
              accessibilityLabel={k === 'del' ? 'Backspace' : k}
              style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}>
              {k === 'del' ? (
                <AppIcon name="backspace" size={22} color={Colors.charcoal} />
              ) : (
                <Text style={styles.keyText}>{k}</Text>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PillButton
          label={`Save ${TRANSACTION_TYPE_META[type].label}`}
          icon="check"
          disabled={!canSave}
          onPress={saveEntry}
          fullWidth
          style={{ backgroundColor: accentColor }}
          variant="primary"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 2,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  headerTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  typeScroll: {
    gap: Spacing.xs,
  },
  typeBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.slate,
  },
  ruleHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  ruleHintText: {
    ...Typography.micro,
    flex: 1,
  },
  amountDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    gap: 6,
  },
  currencySign: {
    fontSize: 30,
    fontWeight: '600',
  },
  amountValue: {
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    color: Colors.charcoal,
    maxWidth: '85%',
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: 6,
  },
  sectionLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginLeft: 2,
  },
  chipScroll: {
    gap: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  catChipLabel: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  subChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  subChipActive: {
    backgroundColor: Colors.charcoal,
    borderColor: Colors.charcoal,
  },
  subChipText: {
    ...Typography.micro,
    color: Colors.slate,
  },
  subChipTextActive: {
    color: Colors.white,
  },
  needWantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  intentTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
    width: 190,
  },
  intentBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intentNeedActive: {
    backgroundColor: Colors.emerald,
  },
  intentWantActive: {
    backgroundColor: Colors.gold,
  },
  intentText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.slate,
  },
  intentTextActive: {
    color: Colors.white,
  },
  accountChip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  accountChipActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  accountChipText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.charcoal,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
  },
  dateChipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
  tagChip: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldLight,
    borderWidth: 1,
    borderColor: '#E9DCC0',
    justifyContent: 'center',
  },
  tagChipActive: {
    backgroundColor: Colors.goldDark,
    borderColor: Colors.goldDark,
  },
  tagChipText: {
    ...Typography.micro,
    color: Colors.goldDark,
  },
  tagChipTextActive: {
    color: Colors.white,
  },
  tagInputRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  tagInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
    color: Colors.charcoal,
  },
  tagAddBtn: {
    minHeight: 42,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagAddBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  noteInput: {
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.charcoal,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.xs,
    marginTop: 2,
  },
  key: {
    width: '31.5%',
    minHeight: 50,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: Colors.surfaceMuted,
    transform: [{ scale: 0.97 }],
  },
  keyText: {
    fontSize: 21,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
});
