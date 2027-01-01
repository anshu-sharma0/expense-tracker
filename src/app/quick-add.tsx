import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import { NewTransactionInput, useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { SpendIntent, TransactionType } from '@/types/finance';
import { TRANSACTION_TYPE_META, normalizeTag } from '@/utils/accounting';
import {
  appendCalcToken,
  evaluateExpression,
  formatExpressionDisplay,
  hasPendingOperator,
  isOperator,
} from '@/utils/calculator';
import { addDays, formatCurrency, generateId, toDateKey } from '@/utils/format';

type PrimaryTab = 'expense' | 'income' | 'transfer' | 'investment';

interface SplitRow {
  id: string;
  categoryId: string;
  amountStr: string;
}

const PRIMARY_TABS: Array<{ key: PrimaryTab; label: string; color: string }> = [
  { key: 'expense', label: 'Expense', color: Colors.terracotta },
  { key: 'income', label: 'Income', color: Colors.emerald },
  { key: 'transfer', label: 'Transfer', color: '#4B6580' },
  { key: 'investment', label: 'Invest', color: Colors.goldDark },
];

const CALC_KEYS = [
  '7', '8', '9', '/',
  '4', '5', '6', '*',
  '1', '2', '3', '-',
  'C', '0', '.', '+',
] as const;

const QUICK_AMOUNTS = [100, 500, 1000, 2500];

const KEY_LABELS: Record<string, string> = {
  '/': '÷',
  '*': '×',
  '-': '−',
  '+': '+',
};

export default function QuickAddModal() {
  const { state, addTransaction, addTransactionsBatch, getSubCategories, addSavedTag } = useMoney();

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

  const defaultBankId =
    state.accounts.find((a) => a.type === 'bank')?.id ?? state.accounts[0]?.id ?? '';
  const defaultCreditOrOtherId =
    state.accounts.find((a) => a.type === 'credit')?.id ??
    state.accounts.find((a) => a.id !== defaultBankId)?.id ??
    defaultBankId;
  const defaultInvestId =
    state.accounts.find((a) => a.type === 'investment')?.id ?? defaultCreditOrOtherId;

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('expense');
  const [isRefund, setIsRefund] = useState(false);
  const [expression, setExpression] = useState('0');
  const [showCalc, setShowCalc] = useState(true);

  const [selectedParentId, setSelectedParentId] = useState<string>(expenseParents[0]?.id ?? '');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string>(defaultBankId);
  const [toAccountId, setToAccountId] = useState<string>(defaultCreditOrOtherId);
  const [spendIntent, setSpendIntent] = useState<SpendIntent>('need');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [note, setNote] = useState('');
  const [dayOffset, setDayOffset] = useState<0 | -1>(0);
  const [receiptUri, setReceiptUri] = useState<string | undefined>(undefined);

  // Split Expense state
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<SplitRow[]>(() => [
    { id: 'sp_1', categoryId: expenseParents[0]?.id ?? '', amountStr: '' },
    { id: 'sp_2', categoryId: expenseParents[1]?.id ?? expenseParents[0]?.id ?? '', amountStr: '' },
  ]);

  const effectiveType: TransactionType =
    primaryTab === 'expense' && isRefund ? 'refund' : primaryTab;

  const parentCategories =
    primaryTab === 'income'
      ? incomeParents
      : primaryTab === 'investment'
        ? investParents
        : expenseParents;

  const subCategories = useMemo(
    () => (selectedParentId ? getSubCategories(selectedParentId) : []),
    [selectedParentId, getSubCategories]
  );

  const evaluatedAmount = useMemo(() => evaluateExpression(expression), [expression]);
  const numericTotal = evaluatedAmount !== null && evaluatedAmount > 0 ? evaluatedAmount : 0;
  const showPreview = hasPendingOperator(expression) && evaluatedAmount !== null;

  const splitAllocated = useMemo(
    () =>
      splits.reduce((sum, row) => {
        const val = Number(row.amountStr.replace(/[^0-9.]/g, ''));
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0),
    [splits]
  );
  const splitRemaining = Math.round((numericTotal - splitAllocated) * 100) / 100;

  const accentColor =
    effectiveType === 'refund'
      ? '#2F6F62'
      : PRIMARY_TABS.find((t) => t.key === primaryTab)?.color ?? Colors.emerald;

  const handleTabChange = (next: PrimaryTab) => {
    setPrimaryTab(next);
    setSelectedSubId(null);
    if (next !== 'expense') {
      setIsRefund(false);
      setSplitMode(false);
    }
    const nextParents =
      next === 'income' ? incomeParents : next === 'investment' ? investParents : expenseParents;
    if (nextParents[0]) setSelectedParentId(nextParents[0].id);

    if (next === 'investment') setToAccountId(defaultInvestId);
    else if (next === 'transfer') setToAccountId(defaultCreditOrOtherId);
  };

  const handleCalcPress = (token: string) => {
    if (token === '=') {
      if (evaluatedAmount !== null && evaluatedAmount >= 0) {
        setExpression(String(evaluatedAmount));
      }
      return;
    }
    setExpression((prev) => appendCalcToken(prev, token));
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

  const handlePickReceipt = async () => {
    try {
      // Loaded dynamically via helper so bundling stays resilient across platforms
      const ImagePicker = await import('expo-image-picker');
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow photo library access to attach a receipt.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.75,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setReceiptUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        'Receipt picker unavailable',
        'Run npx expo install expo-image-picker when online to enable native gallery & camera capture.'
      );
    }
  };

  const handleTakeReceiptPhoto = async () => {
    try {
      const ImagePicker = await import('expo-image-picker');
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow camera access to capture a receipt.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.75,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setReceiptUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        'Camera unavailable',
        'Run npx expo install expo-image-picker when online to enable native camera capture.'
      );
    }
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
    const nextCat = expenseParents[splits.length % expenseParents.length]?.id ?? expenseParents[0]?.id ?? '';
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
  const splitValid =
    !splitMode ||
    (splits.length >= 2 &&
      Math.abs(splitRemaining) < 0.01 &&
      splits.every((r) => Number(r.amountStr) > 0 && Boolean(r.categoryId)));

  const canSave =
    numericTotal > 0 &&
    Boolean(accountId) &&
    (!needsToAccount || (Boolean(toAccountId) && toAccountId !== accountId)) &&
    splitValid;

  const saveEntry = () => {
    if (!canSave) return;
    const entryDate = toDateKey(addDays(new Date(), dayOffset));

    if (splitMode && primaryTab === 'expense' && !isRefund) {
      const splitGroupId = generateId('split');
      const items: NewTransactionInput[] = splits.map((row) => {
        const cat = state.categories.find((c) => c.id === row.categoryId);
        const amt = Math.round(Number(row.amountStr) * 100) / 100;
        return {
          type: 'expense',
          amount: amt,
          categoryId: row.categoryId,
          accountId,
          spendIntent,
          tags: selectedTags,
          splitGroupId,
          receiptUri,
          title: note.trim() ? `${note.trim()} (${cat?.name ?? 'Split'})` : cat?.name ?? 'Split Expense',
          note: note.trim() || `Split bill · ${splits.length} parts`,
          date: entryDate,
        };
      });
      addTransactionsBatch(
        items,
        `Saved split ${formatCurrency(numericTotal, state.currency, { hide: state.hideAmounts })} (${items.length} categories)`
      );
      router.back();
      return;
    }

    const effectiveCategoryId =
      effectiveType === 'transfer' ? undefined : selectedSubId ?? selectedParentId;
    const cat = state.categories.find((c) => c.id === effectiveCategoryId);

    const fallbackTitle =
      effectiveType === 'transfer'
        ? 'Self-Transfer'
        : effectiveType === 'investment'
          ? cat?.name ?? 'Investment Move'
          : effectiveType === 'refund'
            ? `${cat?.name ?? 'Expense'} Refund`
            : cat?.name ?? TRANSACTION_TYPE_META[effectiveType].label;

    addTransaction({
      type: effectiveType,
      amount: Math.round(numericTotal * 100) / 100,
      categoryId: effectiveCategoryId,
      parentCategoryId: selectedSubId ? selectedParentId : undefined,
      accountId,
      toAccountId: needsToAccount ? toAccountId : undefined,
      spendIntent: effectiveType === 'expense' || effectiveType === 'refund' ? spendIntent : undefined,
      tags: selectedTags,
      receiptUri,
      title: note.trim() ? note.trim() : fallbackTitle,
      note: note.trim() ? note.trim() : undefined,
      date: entryDate,
    });
    router.back();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.handleWrap}>
        <View style={styles.handle} />
      </View>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Quick Entry</Text>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setShowCalc((v) => !v)}
            hitSlop={6}
            style={[styles.headerIconBtn, showCalc && styles.headerIconBtnActive]}>
            <AppIcon name="calculator" size={18} color={showCalc ? Colors.emerald : Colors.charcoal} />
          </Pressable>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close quick entry"
            hitSlop={6}
            style={styles.headerIconBtn}>
            <AppIcon name="close" size={20} color={Colors.charcoal} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Clean 4-Segment Toggle: Expense | Income | Transfer | Investment */}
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

        {/* Secondary pills under Expense: Mark as Refund | Split Expense */}
        {primaryTab === 'expense' ? (
          <View style={styles.modePillsRow}>
            <Pressable
              onPress={() => {
                setIsRefund((v) => !v);
                setSplitMode(false);
              }}
              style={[styles.miniToggle, isRefund && styles.refundToggleActive]}>
              <AppIcon name="undo" size={13} color={isRefund ? Colors.white : '#2F6F62'} />
              <Text style={[styles.miniToggleText, isRefund && { color: Colors.white }]}>
                Mark as Refund
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setSplitMode((v) => !v);
                setIsRefund(false);
              }}
              style={[styles.miniToggle, splitMode && styles.splitToggleActive]}>
              <AppIcon name="split" size={13} color={splitMode ? Colors.white : Colors.goldDark} />
              <Text style={[styles.miniToggleText, splitMode && { color: Colors.white }]}>
                Split Expense
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Large Amount Display + Live Calculator Preview */}
        <View style={styles.amountCard}>
          <View style={styles.amountRow}>
            <Text style={[styles.currencySign, { color: accentColor }]}>{state.currency.symbol}</Text>
            <Text style={styles.amountValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatExpressionDisplay(expression)}
            </Text>
          </View>
          {showPreview ? (
            <Text style={[styles.calcPreview, { color: accentColor }]}>
              = {state.currency.symbol}
              {evaluatedAmount?.toLocaleString(state.currency.locale)}
            </Text>
          ) : (
            <Text style={styles.ruleHint} numberOfLines={1}>
              {TRANSACTION_TYPE_META[effectiveType].ruleHint}
            </Text>
          )}

          {/* One-tap presets */}
          <View style={styles.presetRow}>
            {QUICK_AMOUNTS.map((val) => (
              <Pressable
                key={val}
                onPress={() => setExpression(String(val))}
                style={({ pressed }) => [styles.presetChip, pressed && { opacity: 0.7 }]}>
                <Text style={styles.presetText}>
                  {state.currency.symbol}
                  {val.toLocaleString(state.currency.locale)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Built-in Lightweight Calculator Keypad (+, -, *, /) */}
        {showCalc ? (
          <View style={styles.calcWrap}>
            <View style={styles.calcGrid}>
              {CALC_KEYS.map((k) => {
                const isOp = isOperator(k);
                return (
                  <Pressable
                    key={k}
                    onPress={() => handleCalcPress(k)}
                    style={({ pressed }) => [
                      styles.calcKey,
                      isOp && styles.calcKeyOp,
                      k === 'C' && styles.calcKeyClear,
                      pressed && styles.calcKeyPressed,
                    ]}>
                    <Text
                      style={[
                        styles.calcKeyText,
                        isOp && { color: Colors.emerald, fontSize: 22 },
                        k === 'C' && { color: Colors.terracotta },
                      ]}>
                      {KEY_LABELS[k] ?? k}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.calcBottomRow}>
              <Pressable
                onPress={() => handleCalcPress('del')}
                style={({ pressed }) => [styles.calcActionKey, pressed && styles.calcKeyPressed]}>
                <AppIcon name="backspace" size={20} color={Colors.charcoal} />
              </Pressable>
              <Pressable
                onPress={() => handleCalcPress('=')}
                style={({ pressed }) => [
                  styles.calcEqualsKey,
                  { backgroundColor: showPreview ? accentColor : Colors.surfaceMuted },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text
                  style={[
                    styles.calcEqualsText,
                    { color: showPreview ? Colors.white : Colors.slate },
                  ]}>
                  = Evaluate
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Quick-Select Account Chip + Date */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {needsToAccount
              ? 'From Account'
              : effectiveType === 'income' || effectiveType === 'refund'
                ? 'To Account'
                : 'Account'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
            {state.accounts.map((acc) => {
              const active = accountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(acc.id)}
                  style={[styles.accountChip, active && styles.accountChipActive]}>
                  <AppIcon name={acc.icon} size={14} color={active ? Colors.white : acc.accentColor} />
                  <Text style={[styles.accountChipText, active && { color: Colors.white }]}>
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setDayOffset((d) => (d === 0 ? -1 : 0))}
              style={styles.dateChip}>
              <AppIcon name="calendar" size={13} color={Colors.emerald} />
              <Text style={styles.dateChipText}>{dayOffset === 0 ? 'Today' : 'Yesterday'}</Text>
            </Pressable>
          </ScrollView>
        </View>

        {needsToAccount ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {effectiveType === 'investment' ? 'Investment Asset Account' : 'Destination Account'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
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

        {/* Split Expense Builder OR Parent/Sub-Category Icon Grid */}
        {splitMode && primaryTab === 'expense' && !isRefund ? (
          <View style={styles.splitCard}>
            <View style={styles.splitHeader}>
              <View>
                <Text style={styles.splitTitle}>Split Across Categories</Text>
                <Text
                  style={[
                    styles.splitRemaining,
                    { color: Math.abs(splitRemaining) < 0.01 ? Colors.emerald : Colors.terracotta },
                  ]}>
                  {Math.abs(splitRemaining) < 0.01
                    ? 'Balanced cleanly'
                    : `${state.currency.symbol}${Math.abs(splitRemaining).toLocaleString(state.currency.locale)} ${splitRemaining > 0 ? 'unallocated' : 'over total'}`}
                </Text>
              </View>
              <Pressable onPress={splitEvenly} style={styles.evenBtn}>
                <Text style={styles.evenBtnText}>Evenly</Text>
              </Pressable>
            </View>

            {splits.map((row, idx) => (
              <View key={row.id} style={styles.splitRow}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.splitCatScroll}
                  contentContainerStyle={styles.chipScroll}>
                  {expenseParents.map((cat) => {
                    const active = row.categoryId === cat.id;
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
                  onChangeText={(val) => updateSplitRow(row.id, { amountStr: val })}
                  keyboardType="numeric"
                  placeholder={`#${idx + 1} amt`}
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
        ) : effectiveType !== 'transfer' ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {effectiveType === 'investment' ? 'Asset Class' : 'Category'}
            </Text>
            <View style={styles.iconGrid}>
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
                      style={[styles.gridLabel, active && { color: Colors.charcoal, fontWeight: '700' }]}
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

        {/* Separate Need vs Want Toggle */}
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

        {/* Custom Tags */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Tags</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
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

        {/* Receipt Photo Picker (expo-image-picker) */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Receipt Photo</Text>
          {receiptUri ? (
            <View style={styles.receiptBox}>
              <Image source={{ uri: receiptUri }} style={styles.receiptThumb} contentFit="cover" />
              <View style={styles.receiptInfo}>
                <Text style={styles.receiptTitle}>Receipt attached</Text>
                <Pressable onPress={() => setReceiptUri(undefined)} hitSlop={8}>
                  <Text style={styles.receiptRemove}>Remove photo</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.receiptBtnRow}>
              <Pressable onPress={handlePickReceipt} style={styles.receiptBtn}>
                <AppIcon name="image" size={17} color={Colors.emerald} />
                <Text style={styles.receiptBtnText}>Gallery</Text>
              </Pressable>
              <Pressable onPress={handleTakeReceiptPhoto} style={styles.receiptBtn}>
                <AppIcon name="camera" size={17} color={Colors.emerald} />
                <Text style={styles.receiptBtnText}>Camera</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PillButton
          label={
            splitMode
              ? `Save Split (${splits.length})`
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnActive: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C4DBD4',
  },
  scrollBody: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    paddingBottom: Spacing.lg,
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
  },
  miniToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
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
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  currencySign: {
    fontSize: 28,
    fontWeight: '600',
  },
  amountValue: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
    maxWidth: '88%',
  },
  calcPreview: {
    ...Typography.caption,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ruleHint: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  presetRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: 4,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  presetText: {
    ...Typography.micro,
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  calcWrap: {
    gap: 6,
  },
  calcGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 6,
  },
  calcKey: {
    width: '23.4%',
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calcKeyOp: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C5DDD6',
  },
  calcKeyClear: {
    backgroundColor: Colors.terracottaLight,
    borderColor: '#EBD0CB',
  },
  calcKeyPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
  calcKeyText: {
    fontSize: 19,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  calcBottomRow: {
    flexDirection: 'row',
    gap: 8,
  },
  calcActionKey: {
    width: '23.4%',
    minHeight: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calcEqualsKey: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calcEqualsText: {
    ...Typography.caption,
    fontWeight: '700',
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
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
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
    minHeight: 38,
    paddingHorizontal: 12,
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
    width: 82,
    minHeight: 40,
    borderRadius: Radius.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 8,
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
    minHeight: 36,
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
  receiptBtnRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  receiptBtn: {
    flex: 1,
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  receiptBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.emerald,
  },
  receiptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
  },
  receiptThumb: {
    width: 56,
    height: 56,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceMuted,
  },
  receiptInfo: {
    flex: 1,
    gap: 4,
  },
  receiptTitle: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  receiptRemove: {
    ...Typography.caption,
    color: Colors.terracotta,
    fontWeight: '600',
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
