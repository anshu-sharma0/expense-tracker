import { router } from 'expo-router';
import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { FormInput } from '@/components/ui/FormInput';
import { PillButton } from '@/components/ui/PillButton';
import { NewTransactionInput, useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { SpendIntent, TransactionType } from '@/types/finance';
import { TRANSACTION_TYPE_META, normalizeTag } from '@/utils/accounting';
import { addDays, formatCurrency, generateId, toDateKey } from '@/utils/format';
import { triggerLightTap, triggerSuccessHaptic } from '@/utils/haptics';

type PrimaryTab = 'expense' | 'income' | 'transfer' | 'investment';

interface SplitRow {
  id: string;
  categoryId: string;
  amountStr: string;
}

const PRIMARY_TABS: { key: PrimaryTab; label: string; color: string }[] = [
  { key: 'expense', label: 'Expense', color: Colors.terracotta },
  { key: 'income', label: 'Income', color: Colors.emerald },
  { key: 'transfer', label: 'Transfer', color: '#4B6580' },
  { key: 'investment', label: 'Invest', color: Colors.goldDark },
];

function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  const intPart = cleaned.slice(0, dotIdx);
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
  return `${intPart}.${decPart}`;
}

export default function QuickAddModal() {
  const { state, addTransaction, addTransactionsBatch, getSubCategories, addSavedTag } = useMoney();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const amountInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const expenseParents = useMemo(
    () => state.categories.filter((c) => c.type === 'expense' && !c.parentId),
    [state.categories]
  );
  const incomeParents = useMemo(
    () => state.categories.filter((c) => c.type === 'income' && !c.parentId),
    [state.categories]
  );
  const investParents = useMemo(
    () => state.categories.filter((c) => c.type === 'investment' && !c.parentId),
    [state.categories]
  );

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('expense');
  const [isRefund, setIsRefund] = useState(false);
  const [amountStr, setAmountStr] = useState('');
  const [amountFocused, setAmountFocused] = useState(false);

  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [spendIntent, setSpendIntent] = useState<SpendIntent>('need');
  const [showTags, setShowTags] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [note, setNote] = useState('');
  const [dayOffset, setDayOffset] = useState<0 | -1>(0);

  // Split Expense state
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<SplitRow[]>([
    { id: 'sp_1', categoryId: '', amountStr: '' },
    { id: 'sp_2', categoryId: '', amountStr: '' },
  ]);

  const effectiveType: TransactionType =
    primaryTab === 'expense' && isRefund ? 'refund' : primaryTab;

  const parentCategories =
    primaryTab === 'income'
      ? incomeParents
      : primaryTab === 'investment'
        ? investParents
        : expenseParents;

  // Always keep derived selections valid even if user starts empty and adds accounts/categories mid-flow
  const effectiveAccountId = state.accounts.some((a) => a.id === accountId)
    ? accountId
    : (state.accounts.find((a) => a.type === 'bank')?.id ?? state.accounts[0]?.id ?? '');

  const availableDestAccounts = useMemo(
    () => state.accounts.filter((a) => a.id !== effectiveAccountId),
    [state.accounts, effectiveAccountId]
  );

  const effectiveToAccountId = availableDestAccounts.some((a) => a.id === toAccountId)
    ? toAccountId
    : primaryTab === 'investment'
      ? (availableDestAccounts.find((a) => a.type === 'investment')?.id ??
        availableDestAccounts[0]?.id ??
        '')
      : (availableDestAccounts.find((a) => a.type === 'credit')?.id ??
        availableDestAccounts[0]?.id ??
        '');

  const effectiveParentId = parentCategories.some((c) => c.id === selectedParentId)
    ? selectedParentId
    : (parentCategories[0]?.id ?? '');

  const subCategories = useMemo(
    () => (effectiveParentId ? getSubCategories(effectiveParentId) : []),
    [effectiveParentId, getSubCategories]
  );

  const effectiveSubId =
    selectedSubId && subCategories.some((s) => s.id === selectedSubId) ? selectedSubId : null;

  const parsedAmount = Number(amountStr);
  const numericTotal = amountStr !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const normalizedSplits = useMemo(
    () =>
      splits.map((row, idx) => ({
        ...row,
        resolvedCategoryId: expenseParents.some((c) => c.id === row.categoryId)
          ? row.categoryId
          : (expenseParents[idx % Math.max(1, expenseParents.length)]?.id ?? ''),
      })),
    [splits, expenseParents]
  );

  const splitAllocated = useMemo(
    () =>
      normalizedSplits.reduce((sum, row) => {
        const val = Number(row.amountStr);
        return sum + (row.amountStr !== '' && Number.isFinite(val) ? val : 0);
      }, 0),
    [normalizedSplits]
  );
  const splitRemaining = Math.round((numericTotal - splitAllocated) * 100) / 100;

  const accentColor =
    effectiveType === 'refund'
      ? '#2F6F62'
      : (PRIMARY_TABS.find((t) => t.key === primaryTab)?.color ?? Colors.emerald);

  const handleTabChange = (next: PrimaryTab) => {
    triggerLightTap();
    setPrimaryTab(next);
    setSelectedSubId(null);
    setSelectedParentId('');
    if (next !== 'expense') {
      setIsRefund(false);
      setSplitMode(false);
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

  const scrollToEndSoon = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 140);
  };

  const splitEvenly = () => {
    if (numericTotal <= 0 || splits.length === 0) return;
    const each = Math.floor((numericTotal / splits.length) * 100) / 100;
    const remainder = Math.round((numericTotal - each * splits.length) * 100) / 100;
    setSplits((prev) =>
      prev.map((row, idx) => ({
        ...row,
        amountStr: String(idx === 0 ? Math.round((each + remainder) * 100) / 100 : each),
      }))
    );
  };

  const addSplitRow = () => {
    const nextCat = expenseParents[splits.length % Math.max(1, expenseParents.length)]?.id ?? '';
    setSplits((prev) => [...prev, { id: generateId('sp'), categoryId: nextCat, amountStr: '' }]);
  };

  const updateSplitRow = (id: string, patch: Partial<SplitRow>) => {
    setSplits((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeSplitRow = (id: string) => {
    if (splits.length <= 2) return;
    setSplits((prev) => prev.filter((r) => r.id !== id));
  };

  const needsToAccount = effectiveType === 'transfer' || effectiveType === 'investment';
  const needsCategory = effectiveType !== 'transfer';

  const splitValid =
    !splitMode ||
    (expenseParents.length > 0 &&
      normalizedSplits.length >= 2 &&
      Math.abs(splitRemaining) < 0.01 &&
      normalizedSplits.every((r) => Number(r.amountStr) > 0 && Boolean(r.resolvedCategoryId)));

  const validationHint = useMemo(() => {
    if (state.accounts.length === 0) return 'Add an account first to record entries';
    if (numericTotal <= 0) return 'Tap the amount above to enter a value';
    if (needsToAccount && !effectiveToAccountId) return 'Add a second account to complete this move';
    if (splitMode && primaryTab === 'expense' && !isRefund) {
      if (expenseParents.length === 0) return 'Add at least one expense category';
      if (!splitValid) return 'Split amounts must add up to the total';
    } else if (needsCategory && !effectiveParentId) {
      return 'Add a category before saving';
    }
    return null;
  }, [
    state.accounts.length,
    numericTotal,
    needsToAccount,
    effectiveToAccountId,
    splitMode,
    primaryTab,
    isRefund,
    expenseParents.length,
    splitValid,
    needsCategory,
    effectiveParentId,
  ]);

  const canSave = validationHint === null;

  const saveEntry = () => {
    if (!canSave) return;
    Keyboard.dismiss();
    const entryDate = toDateKey(addDays(new Date(), dayOffset));

    if (splitMode && primaryTab === 'expense' && !isRefund) {
      const splitGroupId = generateId('split');
      const items: NewTransactionInput[] = normalizedSplits.map((row) => {
        const cat = state.categories.find((c) => c.id === row.resolvedCategoryId);
        const amt = Math.round(Number(row.amountStr) * 100) / 100;
        return {
          type: 'expense',
          amount: amt,
          categoryId: row.resolvedCategoryId,
          accountId: effectiveAccountId,
          spendIntent,
          tags: selectedTags,
          splitGroupId,
          title: note.trim() ? `${note.trim()} (${cat?.name ?? 'Split'})` : (cat?.name ?? 'Split Expense'),
          note: note.trim() || `Split bill · ${normalizedSplits.length} parts`,
          date: entryDate,
        };
      });
      addTransactionsBatch(
        items,
        `Saved split ${formatCurrency(numericTotal, state.currency, { hide: state.hideAmounts })} (${items.length} categories)`
      );
      triggerSuccessHaptic();
      router.back();
      return;
    }

    const effectiveCategoryId =
      effectiveType === 'transfer' ? undefined : (effectiveSubId ?? effectiveParentId);
    const cat = state.categories.find((c) => c.id === effectiveCategoryId);

    const fallbackTitle =
      effectiveType === 'transfer'
        ? 'Self-Transfer'
        : effectiveType === 'investment'
          ? (cat?.name ?? 'Investment Move')
          : effectiveType === 'refund'
            ? `${cat?.name ?? 'Expense'} Refund`
            : (cat?.name ?? TRANSACTION_TYPE_META[effectiveType].label);

    addTransaction({
      type: effectiveType,
      amount: Math.round(numericTotal * 100) / 100,
      categoryId: effectiveCategoryId,
      parentCategoryId: effectiveSubId ? effectiveParentId : undefined,
      accountId: effectiveAccountId,
      toAccountId: needsToAccount ? effectiveToAccountId : undefined,
      spendIntent: effectiveType === 'expense' || effectiveType === 'refund' ? spendIntent : undefined,
      tags: selectedTags,
      title: note.trim() ? note.trim() : fallbackTitle,
      note: note.trim() ? note.trim() : undefined,
      date: entryDate,
    });
    triggerSuccessHaptic();
    router.back();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior="padding" style={styles.kav}>
        <View style={styles.handleWrap}>
          <View style={styles.handle} />
        </View>

        <View style={styles.header}>
          <Text style={styles.headerTitle}>New Entry</Text>
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              router.back();
            }}
            accessibilityRole="button"
            accessibilityLabel="Close new entry"
            hitSlop={6}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}>
            <AppIcon name="close" size={19} color={Colors.charcoal} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {/* 4-Segment Type Toggle */}
          <View style={styles.segmentTrack}>
            {PRIMARY_TABS.map((tab) => {
              const active = primaryTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => handleTabChange(tab.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.segmentBtn, active && { backgroundColor: tab.color }]}>
                  <Text style={[styles.segmentText, active && { color: Colors.white }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {primaryTab === 'expense' ? (
            <View style={styles.modePillsRow}>
              <Pressable
                onPress={() => {
                  triggerLightTap();
                  setIsRefund((v) => !v);
                  setSplitMode(false);
                }}
                style={[styles.miniToggle, isRefund && styles.refundToggleActive]}>
                <AppIcon name="undo" size={13} color={isRefund ? Colors.white : '#2F6F62'} />
                <Text style={[styles.miniToggleText, isRefund && { color: Colors.white }]}>
                  Refund
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLightTap();
                  setSplitMode((v) => !v);
                  setIsRefund(false);
                }}
                style={[styles.miniToggle, splitMode && styles.splitToggleActive]}>
                <AppIcon name="split" size={13} color={splitMode ? Colors.white : Colors.goldDark} />
                <Text style={[styles.miniToggleText, splitMode && { color: Colors.white }]}>
                  Split bill
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Hero Native Numeric Input Card */}
          <Pressable
            onPress={() => amountInputRef.current?.focus()}
            style={[
              styles.amountCard,
              amountFocused && { borderColor: accentColor, backgroundColor: Colors.surface },
            ]}>
            <Text style={styles.amountEyebrow}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={[styles.currencySign, { color: accentColor }]}>
                {state.currency.symbol}
              </Text>
              <TextInput
                ref={amountInputRef}
                value={amountStr}
                onChangeText={(txt) => setAmountStr(sanitizeDecimalInput(txt))}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                onFocus={() => setAmountFocused(true)}
                onBlur={() => setAmountFocused(false)}
                placeholder="0"
                placeholderTextColor={Colors.slateLight}
                selectionColor={accentColor}
                accessibilityLabel="Transaction amount"
                style={styles.amountInput}
              />
            </View>
            <Text style={styles.ruleHint} numberOfLines={1}>
              {TRANSACTION_TYPE_META[effectiveType].ruleHint}
            </Text>
          </Pressable>

          {/* Account Selector + Date Toggle */}
          <View style={styles.section}>
            <View style={styles.labelRow}>
              <Text style={styles.sectionLabel}>
                {needsToAccount
                  ? 'From Account'
                  : effectiveType === 'income' || effectiveType === 'refund'
                    ? 'To Account'
                    : 'Account'}
              </Text>
              <Pressable
                onPress={() => setDayOffset((d) => (d === 0 ? -1 : 0))}
                style={styles.dateChip}>
                <AppIcon name="calendar" size={13} color={Colors.emerald} />
                <Text style={styles.dateChipText}>{dayOffset === 0 ? 'Today' : 'Yesterday'}</Text>
              </Pressable>
            </View>

            {state.accounts.length === 0 ? (
              <Pressable
                onPress={() => router.push('/accounts')}
                style={styles.emptyInlineCard}>
                <View style={styles.emptyInlineIcon}>
                  <AppIcon name="bank" size={18} color={Colors.emerald} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.emptyInlineTitle}>No accounts yet</Text>
                  <Text style={styles.emptyInlineSub}>Tap to add a bank, cash, or card account</Text>
                </View>
                <AppIcon name="plus" size={18} color={Colors.emerald} />
              </Pressable>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipScroll}>
                {state.accounts.map((acc) => {
                  const active = effectiveAccountId === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => {
                        triggerLightTap();
                        setAccountId(acc.id);
                      }}
                      style={[styles.accountChip, active && styles.accountChipActive]}>
                      <AppIcon
                        name={acc.icon}
                        size={14}
                        color={active ? Colors.white : acc.accentColor}
                      />
                      <Text style={[styles.accountChipText, active && { color: Colors.white }]}>
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {needsToAccount && state.accounts.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {effectiveType === 'investment' ? 'Investment Account' : 'Destination Account'}
              </Text>
              {availableDestAccounts.length === 0 ? (
                <Pressable
                  onPress={() => router.push('/accounts')}
                  style={styles.emptyInlineCard}>
                  <View style={styles.emptyInlineIcon}>
                    <AppIcon name="transfer" size={18} color={accentColor} />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={styles.emptyInlineTitle}>Add a second account</Text>
                    <Text style={styles.emptyInlineSub}>Needed to transfer or invest money</Text>
                  </View>
                  <AppIcon name="plus" size={18} color={accentColor} />
                </Pressable>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.chipScroll}>
                  {availableDestAccounts.map((acc) => {
                    const active = effectiveToAccountId === acc.id;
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
              )}
            </View>
          ) : null}

          {/* Split Expense Builder OR Category Grid */}
          {splitMode && primaryTab === 'expense' && !isRefund ? (
            expenseParents.length === 0 ? (
              <Pressable
                onPress={() => router.push('/categories')}
                style={styles.emptyInlineCard}>
                <View style={styles.emptyInlineIcon}>
                  <AppIcon name="category" size={18} color={Colors.goldDark} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.emptyInlineTitle}>No expense categories yet</Text>
                  <Text style={styles.emptyInlineSub}>Add categories to split this bill</Text>
                </View>
                <AppIcon name="plus" size={18} color={Colors.goldDark} />
              </Pressable>
            ) : (
              <View style={styles.splitCard}>
                <View style={styles.splitHeader}>
                  <View>
                    <Text style={styles.splitTitle}>Split Across Categories</Text>
                    <Text
                      style={[
                        styles.splitRemaining,
                        { color: Math.abs(splitRemaining) < 0.01 ? Colors.emerald : Colors.terracotta },
                      ]}>
                      {numericTotal <= 0
                        ? 'Enter a total amount above'
                        : Math.abs(splitRemaining) < 0.01
                          ? 'Balanced'
                          : `${state.currency.symbol}${Math.abs(splitRemaining).toLocaleString(state.currency.locale)} ${splitRemaining > 0 ? 'remaining' : 'over total'}`}
                    </Text>
                  </View>
                  <Pressable onPress={splitEvenly} style={styles.evenBtn}>
                    <Text style={styles.evenBtnText}>Split evenly</Text>
                  </Pressable>
                </View>

                {normalizedSplits.map((row, idx) => (
                  <View key={row.id} style={styles.splitRow}>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      style={styles.splitCatScroll}
                      contentContainerStyle={styles.chipScroll}>
                      {expenseParents.map((cat) => {
                        const active = row.resolvedCategoryId === cat.id;
                        return (
                          <Pressable
                            key={cat.id}
                            onPress={() => updateSplitRow(row.id, { categoryId: cat.id })}
                            style={[
                              styles.splitCatPill,
                              active && { backgroundColor: cat.color, borderColor: cat.color },
                            ]}>
                            <Text style={[styles.splitCatText, active && { color: Colors.white }]}>
                              {cat.name.split(' ')[0]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <TextInput
                      value={row.amountStr}
                      onChangeText={(val) =>
                        updateSplitRow(row.id, { amountStr: sanitizeDecimalInput(val) })
                      }
                      onFocus={scrollToEndSoon}
                      keyboardType="decimal-pad"
                      placeholder={`#${idx + 1}`}
                      placeholderTextColor={Colors.slateLight}
                      style={styles.splitAmtInput}
                    />
                    {splits.length > 2 ? (
                      <Pressable onPress={() => removeSplitRow(row.id)} hitSlop={8}>
                        <AppIcon name="close" size={16} color={Colors.slateLight} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}

                <Pressable onPress={addSplitRow} style={styles.addSplitBtn}>
                  <AppIcon name="plus" size={14} color={Colors.emerald} />
                  <Text style={styles.addSplitText}>Add another category</Text>
                </Pressable>
              </View>
            )
          ) : effectiveType !== 'transfer' ? (
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.sectionLabel}>
                  {effectiveType === 'investment' ? 'Asset Class' : 'Category'}
                </Text>
                {parentCategories.length > 0 ? (
                  <Pressable onPress={() => router.push('/categories')} hitSlop={6}>
                    <Text style={styles.manageLink}>Manage</Text>
                  </Pressable>
                ) : null}
              </View>

              {parentCategories.length === 0 ? (
                <Pressable
                  onPress={() => router.push('/categories')}
                  style={styles.emptyInlineCard}>
                  <View style={[styles.emptyInlineIcon, { backgroundColor: Colors.goldLight }]}>
                    <AppIcon name="category" size={18} color={Colors.goldDark} />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={styles.emptyInlineTitle}>No categories yet</Text>
                    <Text style={styles.emptyInlineSub}>Tap to create your first category</Text>
                  </View>
                  <AppIcon name="plus" size={18} color={Colors.goldDark} />
                </Pressable>
              ) : (
                <>
                  <View style={styles.iconGrid}>
                    {parentCategories.map((cat) => {
                      const active = effectiveParentId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => {
                            triggerLightTap();
                            setSelectedParentId(cat.id);
                            setSelectedSubId(null);
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.gridTile,
                            active && { borderColor: cat.color, backgroundColor: cat.tint },
                          ]}>
                          <View
                            style={[
                              styles.gridIconWrap,
                              { backgroundColor: active ? Colors.surface : cat.tint },
                            ]}>
                            <AppIcon name={cat.icon} size={18} color={cat.color} />
                          </View>
                          <Text
                            style={[
                              styles.gridLabel,
                              active && { color: Colors.charcoal, fontWeight: '700' },
                            ]}
                            numberOfLines={1}>
                            {cat.name.split(' ')[0]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {subCategories.length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      contentContainerStyle={styles.chipScroll}>
                      <Pressable
                        onPress={() => setSelectedSubId(null)}
                        style={[styles.subChip, effectiveSubId === null && styles.subChipActive]}>
                        <Text
                          style={[
                            styles.subChipText,
                            effectiveSubId === null && styles.subChipTextActive,
                          ]}>
                          General
                        </Text>
                      </Pressable>
                      {subCategories.map((sub) => {
                        const active = effectiveSubId === sub.id;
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
                </>
              )}
            </View>
          ) : null}

          {/* Need vs Want Toggle */}
          {effectiveType === 'expense' || effectiveType === 'refund' ? (
            <View style={styles.needWantRow}>
              <Text style={styles.sectionLabel}>Intent</Text>
              <View style={styles.intentTrack}>
                <Pressable
                  onPress={() => setSpendIntent('need')}
                  style={[styles.intentBtn, spendIntent === 'need' && styles.intentNeedActive]}>
                  <Text style={[styles.intentText, spendIntent === 'need' && styles.intentTextActive]}>
                    Need
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSpendIntent('want')}
                  style={[styles.intentBtn, spendIntent === 'want' && styles.intentWantActive]}>
                  <Text style={[styles.intentText, spendIntent === 'want' && styles.intentTextActive]}>
                    Want
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Title / Note */}
          <FormInput
            label="Note"
            value={note}
            onChangeText={setNote}
            onFocus={scrollToEndSoon}
            placeholder="Title or note (optional)"
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
          />

          {/* Collapsible Tags Section (keeps screen minimal by default) */}
          <Pressable
            onPress={() => {
              triggerLightTap();
              setShowTags((v) => !v);
            }}
            style={styles.tagsToggleRow}>
            <Text style={styles.tagsToggleLabel}>
              {selectedTags.length > 0
                ? `Tags (${selectedTags.map((t) => `#${t}`).join(' ')})`
                : 'Add tags (optional)'}
            </Text>
            <AppIcon
              name={showTags ? 'close' : 'plus'}
              size={15}
              color={Colors.emerald}
            />
          </Pressable>

          {showTags ? (
            <View style={styles.section}>
              {state.savedTags.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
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
              ) : null}
              <View style={styles.tagInputRow}>
                <FormInput
                  value={customTagInput}
                  onChangeText={setCustomTagInput}
                  onFocus={scrollToEndSoon}
                  placeholder="New tag (e.g. Trip)"
                  containerStyle={styles.flexOne}
                  onSubmitEditing={handleAddCustomTag}
                  returnKeyType="done"
                />
                <Pressable onPress={handleAddCustomTag} style={styles.tagAddBtn}>
                  <Text style={styles.tagAddBtnText}>Add</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {validationHint ? (
            <Text style={styles.validationHint} numberOfLines={1}>
              {validationHint}
            </Text>
          ) : null}
          <PillButton
            label={
              splitMode
                ? `Save Split (${normalizedSplits.length})`
                : `Save ${TRANSACTION_TYPE_META[effectiveType].label}`
            }
            icon="check"
            disabled={!canSave}
            onPress={saveEntry}
            fullWidth
            style={{ backgroundColor: accentColor }}
            variant="primary"
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  kav: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  handle: {
    width: 38,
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
    ...Typography.title,
    fontSize: 22,
    color: Colors.charcoal,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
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
    minHeight: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.slate,
  },
  modePillsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: -6,
  },
  miniToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    minHeight: 34,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  refundToggleActive: {
    backgroundColor: '#2F6F62',
    borderColor: '#2F6F62',
  },
  splitToggleActive: {
    backgroundColor: Colors.goldDark,
    borderColor: Colors.goldDark,
  },
  miniToggleText: {
    ...Typography.micro,
    color: Colors.charcoal,
  },
  amountCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  amountEyebrow: {
    ...Typography.micro,
    color: Colors.slateLight,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    minHeight: 54,
  },
  currencySign: {
    fontSize: 30,
    fontWeight: '600',
  },
  amountInput: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '700',
    letterSpacing: -1,
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
    minWidth: 80,
    maxWidth: '82%',
    textAlign: 'center',
    paddingVertical: 0,
  },
  ruleHint: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  section: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.45,
    marginLeft: 2,
  },
  manageLink: {
    ...Typography.micro,
    color: Colors.emerald,
  },
  chipScroll: {
    gap: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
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
    minHeight: 30,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
  },
  dateChipText: {
    ...Typography.micro,
    color: Colors.emerald,
  },
  emptyInlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  emptyInlineIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.emeraldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInlineTitle: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  emptyInlineSub: {
    ...Typography.micro,
    color: Colors.slate,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridTile: {
    width: '23%',
    flexGrow: 1,
    minHeight: 68,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    gap: 4,
  },
  gridIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: Colors.slate,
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
  splitCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#EADDC2',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  splitTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
    fontSize: 14,
  },
  splitRemaining: {
    ...Typography.micro,
    marginTop: 2,
  },
  evenBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldLight,
  },
  evenBtnText: {
    ...Typography.micro,
    color: Colors.goldDark,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  splitCatScroll: {
    flex: 1,
  },
  splitCatPill: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  splitCatText: {
    ...Typography.micro,
    color: Colors.charcoal,
  },
  splitAmtInput: {
    width: 84,
    minHeight: 42,
    borderRadius: Radius.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 10,
    fontSize: 14,
    color: Colors.charcoal,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  addSplitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 38,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  addSplitText: {
    ...Typography.micro,
    color: Colors.emerald,
  },
  needWantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  intentTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
    width: 192,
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
  tagsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tagsToggleLabel: {
    ...Typography.caption,
    color: Colors.charcoal,
    flex: 1,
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
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  tagAddBtn: {
    minHeight: TouchTarget.min + 2,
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
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
    gap: 6,
  },
  validationHint: {
    ...Typography.micro,
    color: Colors.slate,
    textAlign: 'center',
  },
});
