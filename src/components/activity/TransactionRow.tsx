import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types/finance';
import { formatShortDate } from '@/utils/format';

interface TransactionRowProps {
  transaction: Transaction;
  onPress?: () => void;
  showDate?: boolean;
}

export function TransactionRow({ transaction, onPress, showDate = false }: TransactionRowProps) {
  const { getCategory, getCategoryDisplayLabel, getAccount } = useMoney();
  const category = getCategory(transaction.categoryId);
  const categoryLabel = getCategoryDisplayLabel(transaction.categoryId);
  const account = getAccount(transaction.accountId);
  const toAccount = getAccount(transaction.toAccountId);

  const isIncome = transaction.type === 'income';
  const isRefund = transaction.type === 'refund';
  const isTransfer = transaction.type === 'transfer';
  const isInvestment = transaction.type === 'investment';

  const iconName = isTransfer
    ? 'transfer'
    : isInvestment
      ? category?.icon ?? 'trendingUp'
      : category?.icon ?? (isIncome || isRefund ? 'incomeArrow' : 'expenseArrow');

  const iconColor = isTransfer
    ? '#4B6580'
    : isInvestment
      ? Colors.goldDark
      : isRefund
        ? '#2F6F62'
        : category?.color ?? (isIncome ? Colors.emerald : Colors.terracotta);

  const iconBg = isTransfer
    ? '#EBF0F5'
    : isInvestment
      ? Colors.goldLight
      : isRefund
        ? '#E7F1EE'
        : category?.tint ?? (isIncome ? Colors.emeraldLight : Colors.terracottaLight);

  const amountColor = isTransfer
    ? '#4B6580'
    : isInvestment
      ? Colors.goldDark
      : isRefund
        ? '#2F6F62'
        : isIncome
          ? Colors.emerald
          : Colors.charcoal;

  const displayAmount =
    isIncome || isRefund
      ? transaction.amount
      : isTransfer || isInvestment
        ? transaction.amount
        : -transaction.amount;

  const metaParts: string[] = [];
  if (isTransfer) {
    metaParts.push(`${account?.name ?? 'Account'} → ${toAccount?.name ?? 'Account'}`);
  } else if (isInvestment) {
    metaParts.push(`Invest · ${account?.name ?? 'Bank'} → ${toAccount?.name ?? 'Asset'}`);
  } else {
    if (isRefund) metaParts.push('Refund');
    if (categoryLabel) metaParts.push(categoryLabel);
    if (account?.name) metaParts.push(account.name);
  }
  if (showDate) {
    metaParts.push(formatShortDate(transaction.date));
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, onPress && pressed && styles.pressed]}>
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <AppIcon name={iconName} size={20} color={iconColor} />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {transaction.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {metaParts.join(' · ')}
        </Text>
        {(transaction.spendIntent ||
          transaction.tags.length > 0 ||
          transaction.splitGroupId ||
          transaction.receiptUri) ? (
          <View style={styles.badgeRow}>
            {transaction.spendIntent ? (
              <View
                style={[
                  styles.intentBadge,
                  transaction.spendIntent === 'want' ? styles.wantBadge : styles.needBadge,
                ]}>
                <Text
                  style={[
                    styles.intentText,
                    {
                      color:
                        transaction.spendIntent === 'want' ? Colors.goldDark : Colors.emerald,
                    },
                  ]}>
                  {transaction.spendIntent === 'want' ? 'Want' : 'Need'}
                </Text>
              </View>
            ) : null}
            {transaction.splitGroupId ? (
              <View style={styles.tagBadge}>
                <Text style={styles.tagText}>Split</Text>
              </View>
            ) : null}
            {transaction.receiptUri ? (
              <View style={styles.tagBadge}>
                <Text style={styles.tagText}>Receipt</Text>
              </View>
            ) : null}
            {transaction.tags.slice(0, 2).map((tag) => (
              <View key={tag} style={styles.tagBadge}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.right}>
        <AmountText
          value={displayAmount}
          signed={!isTransfer && !isInvestment}
          style={[styles.amount, { color: amountColor }]}
        />
        {isTransfer ? (
          <Text style={styles.subBadge}>Net 0</Text>
        ) : isInvestment ? (
          <Text style={styles.subBadge}>Asset</Text>
        ) : isRefund ? (
          <Text style={[styles.subBadge, { color: '#2F6F62' }]}>−Exp</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
    minHeight: 64,
  },
  pressed: {
    backgroundColor: Colors.surfaceMuted,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    ...Typography.bodyMedium,
    color: Colors.charcoal,
  },
  meta: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.slate,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  intentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.pill,
  },
  needBadge: {
    backgroundColor: Colors.emeraldLight,
  },
  wantBadge: {
    backgroundColor: Colors.goldLight,
  },
  intentText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
  },
  right: {
    alignItems: 'flex-end',
    maxWidth: 120,
    gap: 2,
  },
  amount: {
    ...Typography.subheading,
    fontSize: 15,
  },
  subBadge: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slateLight,
  },
});
