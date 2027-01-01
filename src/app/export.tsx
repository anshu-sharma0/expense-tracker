import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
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
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { computePeriodMetrics } from '@/utils/accounting';
import { filterTransactionsInCycle } from '@/utils/budgetCycle';
import { buildTransactionsCsv } from '@/utils/format';
import { triggerLightTap, triggerSuccessHaptic } from '@/utils/haptics';
import { buildMonthlyPdfHtml } from '@/utils/pdfReport';

type ExportFormat = 'pdf' | 'csv';

export default function ExportScreen() {
  const { state, budgetCycle } = useMoney();
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [scope, setScope] = useState<'cycle' | 'all'>('cycle');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (scope === 'all') return state.transactions;
    return filterTransactionsInCycle(state.transactions, budgetCycle);
  }, [state.transactions, scope, budgetCycle]);

  const metrics = useMemo(
    () => computePeriodMetrics(filtered, state.categories),
    [filtered, state.categories]
  );

  const csvPayload = useMemo(
    () => buildTransactionsCsv(filtered, state.categories, state.accounts),
    [filtered, state.categories, state.accounts]
  );

  const periodLabel = scope === 'cycle' ? budgetCycle.label : 'All Recorded History';

  const handleExportPdf = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const html = buildMonthlyPdfHtml({
        periodLabel,
        currency: state.currency,
        metrics,
        transactions: filtered,
        categories: state.categories,
        accounts: state.accounts,
      });

      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        setStatus(`Opened printable monthly PDF view (${filtered.length} entries).`);
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: `Aureus Statement — ${periodLabel}`,
            UTI: 'com.adobe.pdf',
          });
        } else {
          await Print.printAsync({ uri });
        }
        setStatus(`Generated PDF statement for ${periodLabel}.`);
      }
      triggerSuccessHaptic();
    } catch {
      setStatus('Could not generate PDF preview in this environment.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await Share.share({
        title: `aureus-money-${scope}.csv`,
        message: csvPayload,
      });
      triggerSuccessHaptic();
      setStatus(`Prepared ${filtered.length} transactions as CSV.`);
    } catch {
      setStatus('CSV preview is ready to copy above.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Export Reports" eyebrow="CSV & Printable PDF" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Card rounded="xl" style={styles.statCard}>
          <View style={styles.statRow}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Entries</Text>
              <Text style={styles.statVal}>{filtered.length}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Income</Text>
              <AmountText value={metrics.income} compact style={[styles.statVal, { color: Colors.emerald }]} />
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Net Spend</Text>
              <AmountText value={metrics.netExpense} compact style={[styles.statVal, { color: Colors.terracotta }]} />
            </View>
          </View>
        </Card>

        <Text style={styles.label}>Report Period</Text>
        <View style={styles.pillRow}>
          <Pressable
            onPress={() => {
              triggerLightTap();
              setScope('cycle');
            }}
            style={[styles.pill, scope === 'cycle' && styles.pillActive]}>
            <Text style={[styles.pillText, scope === 'cycle' && styles.pillTextActive]}>
              Current Cycle
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerLightTap();
              setScope('all');
            }}
            style={[styles.pill, scope === 'all' && styles.pillActive]}>
            <Text style={[styles.pillText, scope === 'all' && styles.pillTextActive]}>
              All Time
            </Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Export Format</Text>
        <View style={styles.pillRow}>
          <Pressable
            onPress={() => {
              triggerLightTap();
              setFormat('pdf');
            }}
            style={[styles.pill, format === 'pdf' && styles.pillActive]}>
            <Text style={[styles.pillText, format === 'pdf' && styles.pillTextActive]}>
              Monthly PDF
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerLightTap();
              setFormat('csv');
            }}
            style={[styles.pill, format === 'csv' && styles.pillActive]}>
            <Text style={[styles.pillText, format === 'csv' && styles.pillTextActive]}>
              Free CSV
            </Text>
          </Pressable>
        </View>

        {format === 'pdf' ? (
          <Card rounded="lg" style={styles.pdfPreviewCard}>
            <Text style={styles.pdfBrand}>Aureus Money Statement</Text>
            <Text style={styles.pdfMeta}>
              {periodLabel} · Printable luxury summary including Income, Net Expenses, Savings Rate, Category Breakdown, and full Transaction Ledger.
            </Text>
            <View style={styles.pdfBadgeRow}>
              <View style={styles.pdfBadge}>
                <Text style={styles.pdfBadgeText}>expo-print</Text>
              </View>
              <View style={styles.pdfBadge}>
                <Text style={styles.pdfBadgeText}>expo-sharing</Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card rounded="lg" style={styles.previewCard}>
            <Text style={styles.mono} numberOfLines={12}>
              {csvPayload}
            </Text>
          </Card>
        )}

        <PillButton
          label={
            busy
              ? 'Preparing...'
              : format === 'pdf'
                ? 'Export Printable PDF'
                : 'Share Free CSV'
          }
          icon={format === 'pdf' ? 'receipt' : 'share'}
          disabled={busy || filtered.length === 0}
          onPress={format === 'pdf' ? handleExportPdf : handleExportCsv}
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
    paddingBottom: Spacing.xxxl + Spacing.lg,
    gap: Spacing.sm,
  },
  statCard: {
    padding: Spacing.lg,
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
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: 18,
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
  pdfPreviewCard: {
    gap: Spacing.xs,
    backgroundColor: '#FCFBF9',
    borderColor: '#D4E4DF',
  },
  pdfBrand: {
    ...Typography.subheading,
    color: Colors.emerald,
  },
  pdfMeta: {
    ...Typography.caption,
    color: Colors.slate,
    lineHeight: 19,
  },
  pdfBadgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  pdfBadge: {
    backgroundColor: Colors.emeraldLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  pdfBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.emerald,
  },
  previewCard: {
    backgroundColor: Colors.surfaceMuted,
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
