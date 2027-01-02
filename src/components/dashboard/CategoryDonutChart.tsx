import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import type { Transaction } from '@/types/finance';
import {
  BreakdownMode,
  computeCategoryBreakdown,
} from '@/utils/dashboardMetrics';
import { triggerLightTap } from '@/utils/haptics';

interface CategoryDonutChartProps {
  transactions: Transaction[];
  title?: string;
  subtitle?: string;
}

const DONUT_SIZE = 152;
const RING_THICKNESS = 20;
const HALF = DONUT_SIZE / 2;

const MODES: { key: BreakdownMode; label: string }[] = [
  { key: 'expense', label: 'Expense' },
  { key: 'income', label: 'Income' },
  { key: 'need_want', label: 'Need / Want' },
];

function ArcSegment({
  startDeg,
  sweepDeg,
  color,
  dimmed,
}: {
  startDeg: number;
  sweepDeg: number;
  color: string;
  dimmed: boolean;
}) {
  return (
    <View
      style={[
        styles.arcOuter,
        { transform: [{ rotate: `${startDeg}deg` }], opacity: dimmed ? 0.25 : 1 },
      ]}
      pointerEvents="none">
      <View style={styles.rightClip}>
        <View
          style={[
            styles.arcRotator,
            { transform: [{ rotate: `${sweepDeg}deg` }] },
          ]}>
          <View style={styles.leftClip}>
            <View style={[styles.fullRing, { borderColor: color }]} />
          </View>
        </View>
      </View>
    </View>
  );
}

export function CategoryDonutChart({
  transactions,
  title = 'Breakdown & Stats',
  subtitle = 'Tap a row to focus',
}: CategoryDonutChartProps) {
  const { state } = useMoney();
  const [mode, setMode] = useState<BreakdownMode>('expense');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const breakdown = useMemo(
    () => computeCategoryBreakdown(transactions, state.categories, mode),
    [transactions, state.categories, mode]
  );

  const activeSlice = useMemo(
    () => breakdown.slices.find((s) => s.id === selectedId) ?? null,
    [breakdown.slices, selectedId]
  );

  const segments = useMemo(() => {
    const list: { key: string; sliceId: string; startDeg: number; sweepDeg: number; color: string }[] = [];
    if (breakdown.total <= 0) return list;

    let cursor = 0;
    for (const slice of breakdown.slices) {
      const fullSweep = (slice.amount / breakdown.total) * 360;
      if (fullSweep <= 0.3) continue;
      const gap = breakdown.slices.length > 1 && fullSweep > 4 ? 1.5 : 0;
      const drawable = Math.max(0.5, fullSweep - gap);

      if (drawable > 180) {
        list.push({
          key: `${slice.id}_a`,
          sliceId: slice.id,
          startDeg: cursor,
          sweepDeg: 180,
          color: slice.color,
        });
        list.push({
          key: `${slice.id}_b`,
          sliceId: slice.id,
          startDeg: cursor + 180,
          sweepDeg: drawable - 180,
          color: slice.color,
        });
      } else {
        list.push({
          key: slice.id,
          sliceId: slice.id,
          startDeg: cursor,
          sweepDeg: drawable,
          color: slice.color,
        });
      }
      cursor += fullSweep;
    }
    return list;
  }, [breakdown]);

  const handleSwitchMode = (next: BreakdownMode) => {
    triggerLightTap();
    setMode(next);
    setSelectedId(null);
  };

  const centerLabel = activeSlice
    ? activeSlice.name
    : mode === 'income'
      ? 'Total In'
      : mode === 'need_want'
        ? 'Net Spend'
        : 'Net Spend';

  const centerValue = activeSlice ? activeSlice.amount : breakdown.total;
  const centerSub = activeSlice
    ? `${activeSlice.sharePct}% · ${activeSlice.txCount} txn${activeSlice.txCount === 1 ? '' : 's'}`
    : `${breakdown.totalTxCount} txn${breakdown.totalTxCount === 1 ? '' : 's'}`;

  const topSlice = breakdown.slices[0];
  const avgPerTxn =
    breakdown.totalTxCount > 0 ? Math.round(breakdown.total / breakdown.totalTxCount) : 0;

  return (
    <Card rounded="lg" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.flexOne}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>

      {/* Mode Switcher: Expense | Income | Need / Want */}
      <View style={styles.modeTrack}>
        {MODES.map((item) => {
          const active = mode === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => handleSwitchMode(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.modeBtn, active && styles.modeBtnActive]}>
              <Text style={[styles.modeText, active && styles.modeTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {breakdown.slices.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>
            No {mode === 'income' ? 'income' : 'spending'} recorded for this period yet.
          </Text>
        </View>
      ) : (
        <>
          {/* Centered Donut Ring with Interactive Focus Readout */}
          <View style={styles.donutStage}>
            <Pressable
              onPress={() => {
                if (selectedId) {
                  triggerLightTap();
                  setSelectedId(null);
                }
              }}
              accessibilityLabel="Reset chart selection"
              style={styles.donutWrap}>
              <View style={styles.donutTrack} />
              {segments.map((seg) => (
                <ArcSegment
                  key={seg.key}
                  startDeg={seg.startDeg}
                  sweepDeg={seg.sweepDeg}
                  color={seg.color}
                  dimmed={Boolean(selectedId && seg.sliceId !== selectedId)}
                />
              ))}
              <View style={styles.donutHole}>
                <Text style={styles.holeLabel} numberOfLines={1}>
                  {centerLabel}
                </Text>
                <AmountText value={centerValue} compact style={styles.holeValue} />
                <Text style={styles.holeSub} numberOfLines={1}>
                  {centerSub}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Complete Stats List — EVERY category shown with amount, % share, txCount & bar */}
          <View style={styles.list}>
            {breakdown.slices.map((slice) => {
              const active = selectedId === slice.id;
              return (
                <Pressable
                  key={slice.id}
                  onPress={() => {
                    triggerLightTap();
                    setSelectedId((prev) => (prev === slice.id ? null : slice.id));
                  }}
                  style={[styles.row, active && styles.rowActive]}>
                  <View style={styles.rowTop}>
                    <View style={[styles.rowIcon, { backgroundColor: slice.tint }]}>
                      <AppIcon name={slice.icon ?? 'other'} size={15} color={slice.color} />
                    </View>
                    <View style={styles.rowMeta}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {slice.name}
                      </Text>
                      <Text style={styles.rowCount}>
                        {slice.txCount} txn{slice.txCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View style={styles.rowRight}>
                      <AmountText value={slice.amount} compact style={styles.rowAmt} />
                      <Text style={[styles.rowPct, { color: slice.color }]}>
                        {slice.sharePct}%
                      </Text>
                    </View>
                  </View>
                  <ProgressBar
                    progress={breakdown.total > 0 ? slice.amount / breakdown.total : 0}
                    color={slice.color}
                    trackColor={Colors.surfaceMuted}
                    height={5}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Mini KPI Strip */}
          <View style={styles.kpiStrip}>
            <View style={styles.kpiCell}>
              <Text style={styles.kpiLabel}>
                {mode === 'need_want' ? 'Groups' : 'Categories'}
              </Text>
              <Text style={styles.kpiVal}>{breakdown.slices.length}</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiLabel}>Avg / txn</Text>
              <AmountText value={avgPerTxn} compact style={styles.kpiVal} />
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiLabel}>Top</Text>
              <Text style={styles.kpiVal} numberOfLines={1}>
                {topSlice ? topSlice.name : '—'}
              </Text>
            </View>
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flexOne: {
    flex: 1,
  },
  title: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.slate,
  },
  modeTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modeBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modeText: {
    ...Typography.micro,
    color: Colors.slate,
  },
  modeTextActive: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  emptyWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.slateLight,
  },
  donutStage: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  donutWrap: {
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutTrack: {
    position: 'absolute',
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    borderRadius: HALF,
    borderWidth: RING_THICKNESS,
    borderColor: Colors.surfaceMuted,
  },
  arcOuter: {
    position: 'absolute',
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    top: 0,
    left: 0,
  },
  rightClip: {
    position: 'absolute',
    left: HALF,
    top: 0,
    width: HALF,
    height: DONUT_SIZE,
    overflow: 'hidden',
  },
  arcRotator: {
    position: 'absolute',
    left: -HALF,
    top: 0,
    width: DONUT_SIZE,
    height: DONUT_SIZE,
  },
  leftClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: HALF,
    height: DONUT_SIZE,
    overflow: 'hidden',
  },
  fullRing: {
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    borderRadius: HALF,
    borderWidth: RING_THICKNESS,
  },
  donutHole: {
    width: DONUT_SIZE - RING_THICKNESS * 2,
    height: DONUT_SIZE - RING_THICKNESS * 2,
    borderRadius: (DONUT_SIZE - RING_THICKNESS * 2) / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 1,
  },
  holeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  holeValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  holeSub: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slateLight,
    fontVariant: ['tabular-nums'],
  },
  list: {
    gap: 8,
  },
  row: {
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FCFBF9',
  },
  rowActive: {
    borderColor: Colors.emerald,
    backgroundColor: Colors.emeraldLight,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMeta: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  rowCount: {
    fontSize: 10.5,
    color: Colors.slate,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  rowAmt: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.charcoal,
  },
  rowPct: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  kpiStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 10,
    paddingHorizontal: Spacing.xs,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  kpiDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.border,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
});
