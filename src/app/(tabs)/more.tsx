import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { AppIconName, CurrencyConfig } from '@/types/finance';
import { CURRENCIES } from '@/utils/format';
import { triggerLightTap } from '@/utils/haptics';
import { computeRecurringSummary, getUdhaarRemainingAmount } from '@/utils/indiaTools';

interface MenuItemProps {
  icon: AppIconName;
  iconColor: string;
  iconBg: string;
  title: string;
  subtitle: string;
  value?: React.ReactNode;
  onPress: () => void;
}

function MenuItemRow({ icon, iconColor, iconBg, title, subtitle, value, onPress }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}>
      <View style={[styles.menuIconWrap, { backgroundColor: iconBg }]}>
        <AppIcon name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.menuContent}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {value ? <View style={styles.menuValue}>{value}</View> : null}
      <AppIcon name="chevronRight" size={16} color={Colors.slateLight} />
    </Pressable>
  );
}

const CURRENCY_KEYS: CurrencyConfig['code'][] = ['INR', 'USD', 'EUR', 'GBP'];

export default function MoreScreen() {
  const { state, totalNetWorth, setCurrency } = useMoney();

  const pendingUdhaar = useMemo(() => {
    let count = 0;
    let net = 0;
    for (const u of state.udhaar) {
      const rem = getUdhaarRemainingAmount(u);
      if (rem <= 0) continue;
      count += 1;
      net += u.direction === 'lent' ? rem : -rem;
    }
    return { count, net };
  }, [state.udhaar]);

  const recurringSummary = useMemo(
    () => computeRecurringSummary(state.recurring),
    [state.recurring]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader eyebrow="Workspace" title="More" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Primary Modules */}
        <Text style={styles.sectionLabel}>Management</Text>
        <Card rounded="lg" padded={false} style={styles.groupCard}>
          <MenuItemRow
            icon="bank"
            iconColor={Colors.emerald}
            iconBg={Colors.emeraldLight}
            title="Accounts"
            subtitle={
              state.accounts.length > 0
                ? `${state.accounts.length} account${state.accounts.length > 1 ? 's' : ''}`
                : 'No accounts yet'
            }
            value={
              state.accounts.length > 0 ? (
                <AmountText value={totalNetWorth} compact style={styles.badgeAmount} />
              ) : undefined
            }
            onPress={() => router.push('/accounts')}
          />
          <View style={styles.divider} />
          <MenuItemRow
            icon="category"
            iconColor={Colors.goldDark}
            iconBg={Colors.goldLight}
            title="Categories"
            subtitle={
              state.categories.length > 0
                ? `${state.categories.length} label${state.categories.length > 1 ? 's' : ''}`
                : 'No categories yet'
            }
            onPress={() => router.push('/categories')}
          />
          <View style={styles.divider} />
          <MenuItemRow
            icon="handshake"
            iconColor={Colors.terracotta}
            iconBg={Colors.terracottaLight}
            title="Udhaar Ledger"
            subtitle={
              pendingUdhaar.count > 0
                ? `${pendingUdhaar.count} unsettled`
                : 'All clear'
            }
            value={
              pendingUdhaar.count > 0 ? (
                <AmountText
                  value={pendingUdhaar.net}
                  compact
                  signed
                  style={[
                    styles.badgeAmount,
                    { color: pendingUdhaar.net >= 0 ? Colors.emerald : Colors.terracotta },
                  ]}
                />
              ) : undefined
            }
            onPress={() => router.push('/udhaar')}
          />
          <View style={styles.divider} />
          <MenuItemRow
            icon="repeat"
            iconColor="#3C6E71"
            iconBg="#E8F1F2"
            title="Recurring"
            subtitle={
              state.recurring.length > 0
                ? 'Bills, EMIs, OTT & SIPs'
                : 'No schedules yet'
            }
            value={
              recurringSummary.totalOutflowMonthly > 0 ? (
                <AmountText
                  value={recurringSummary.totalOutflowMonthly}
                  compact
                  style={styles.badgeAmount}
                />
              ) : undefined
            }
            onPress={() => router.push('/recurring')}
          />
        </Card>

        {/* Data & Export */}
        <Text style={styles.sectionLabel}>Insights & Data</Text>
        <Card rounded="lg" padded={false} style={styles.groupCard}>
          <MenuItemRow
            icon="barChart"
            iconColor={Colors.goldDark}
            iconBg={Colors.goldLight}
            title="Analytics & Stats"
            subtitle="Pie charts, cashflow & breakdowns"
            onPress={() => router.push('/stats')}
          />
          <View style={styles.divider} />
          <MenuItemRow
            icon="export"
            iconColor={Colors.emerald}
            iconBg={Colors.emeraldLight}
            title="Export Reports"
            subtitle={
              state.transactions.length > 0
                ? `CSV & PDF · ${state.transactions.length} entries`
                : 'CSV & printable PDF reports'
            }
            onPress={() => router.push('/export')}
          />
        </Card>

        {/* Currency Preferences */}
        <Text style={styles.sectionLabel}>Display Currency</Text>
        <Card rounded="lg" style={styles.currencyCard}>
          <Text style={styles.currencyHint}>
            Updates every balance, chart, and export across the app.
          </Text>
          <View style={styles.currencyRow}>
            {CURRENCY_KEYS.map((code) => {
              const cfg = CURRENCIES[code];
              const active = state.currency.code === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => {
                    triggerLightTap();
                    setCurrency(code);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.currencyPill, active && styles.currencyPillActive]}>
                  <Text style={[styles.currencySymbol, active && styles.currencyTextActive]}>
                    {cfg.symbol}
                  </Text>
                  <Text style={[styles.currencyCode, active && styles.currencyTextActive]}>
                    {code}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <View style={styles.footer}>
          <AppIcon name="sparkle" size={14} color={Colors.gold} />
          <Text style={styles.footerText}>Aureus Money · Crafted for calm clarity</Text>
        </View>
      </ScrollView>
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
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.sm,
    marginLeft: 4,
  },
  groupCard: {
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    minHeight: 68,
  },
  menuRowPressed: {
    backgroundColor: Colors.surfaceMuted,
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  menuTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  menuSubtitle: {
    ...Typography.caption,
    color: Colors.slate,
  },
  menuValue: {
    marginRight: 2,
  },
  badgeAmount: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 72,
    marginRight: Spacing.md,
  },
  currencyCard: {
    gap: Spacing.sm,
  },
  currencyHint: {
    ...Typography.caption,
    color: Colors.slate,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  currencyPill: {
    flex: 1,
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  currencyPillActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  currencyCode: {
    ...Typography.micro,
    color: Colors.slate,
  },
  currencyTextActive: {
    color: Colors.white,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: Spacing.xl,
  },
  footerText: {
    ...Typography.caption,
    color: Colors.slateLight,
  },
});
