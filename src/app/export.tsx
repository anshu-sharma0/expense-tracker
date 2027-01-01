import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmountText } from '@/components/ui/AmountText';
import { Card } from '@/components/ui/Card';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useMoney } from '@/store/MoneyContext';
import { serializeMoneyState } from '@/store/storageSchema';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { buildTransactionsCsv, getMonthKey } from '@/utils/format';

export default function ExportScreen() {
  const { state } = useMoney();
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [scope, setScope] = useState<'all' | 'month'>('month');
  const [status, setStatus] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (scope === 'all') return state.transactions;
    const key = getMonthKey(new Date());
    return state.transactions.filter((tx) => getMonthKey(tx.date) === key);
  }, [state.transactions, scope]);

  const payload = useMemo(() => {
    if (format === 'csv') {
      return buildTransactionsCsv(filtered, state.categories, state.accounts);
    }
    return serializeMoneyState({
      ...state,
      transactions: filtered,
    });
  }, [format, filtered, state]);

  const totalVolume = useMemo(
    () => filtered.reduce((s, t) => s + t.amount, 0),
    [filtered]
  );

  const handleShare = async () => {
    try {
      await Share.share({
        title: `aureus-export.${format}`,
        message: payload,
      });
      setStatus(`Prepared ${filtered.length} records as ${format.toUpperCase()}.`);
    } catch {
      setStatus('Export preview is ready to copy above.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Export" eyebrow="Portable Data" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Card rounded="xl" style={styles.statCard}>
          <View style={styles.statRow}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Records</Text>
              <Text style={styles.statVal}>{filtered.length}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Volume</Text>
              <AmountText value={totalVolume} compact style={styles.statVal} />
            </View>
          </View>
        </Card>

        <Text style={styles.label}>Time Range</Text>
        <View style={styles.pillRow}>
          <Pressable
            onPress={() => setScope('month')}
            style={[styles.pill, scope === 'month' && styles.pillActive]}>
            <Text style={[styles.pillText, scope === 'month' && styles.pillTextActive]}>
              This Month
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setScope('all')}
            style={[styles.pill, scope === 'all' && styles.pillActive]}>
            <Text style={[styles.pillText, scope === 'all' && styles.pillTextActive]}>
              All Time
            </Text>
          </Pressable>
        </View>

        <Text style={styles.label}>File Format</Text>
        <View style={styles.pillRow}>
          <Pressable
            onPress={() => setFormat('csv')}
            style={[styles.pill, format === 'csv' && styles.pillActive]}>
            <Text style={[styles.pillText, format === 'csv' && styles.pillTextActive]}>
              CSV Spreadsheet
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFormat('json')}
            style={[styles.pill, format === 'json' && styles.pillActive]}>
            <Text style={[styles.pillText, format === 'json' && styles.pillTextActive]}>
              JSON Backup
            </Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Preview</Text>
        <Card rounded="lg" style={styles.previewCard}>
          <Text style={styles.mono} numberOfLines={12}>
            {payload}
          </Text>
        </Card>

        <PillButton
          label={`Share ${format.toUpperCase()} Export`}
          icon="share"
          onPress={handleShare}
          fullWidth
        />

        {status ? <Text style={styles.statusText}>{status}</Text> : null}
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
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  statCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.border,
  },
  statLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  label: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginTop: 6,
    marginLeft: 4,
  },
  pillRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  pill: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  pillText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  pillTextActive: {
    color: Colors.white,
  },
  previewCard: {
    backgroundColor: Colors.surfaceMuted,
    marginBottom: Spacing.xs,
  },
  mono: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.charcoal,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  statusText: {
    ...Typography.caption,
    color: Colors.emerald,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});
