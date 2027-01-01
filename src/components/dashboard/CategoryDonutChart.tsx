import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AmountText } from '@/components/ui/AmountText';
import { Card } from '@/components/ui/Card';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import type { CategorySlice } from '@/utils/dashboardMetrics';

interface CategoryDonutChartProps {
  total: number;
  slices: CategorySlice[];
}

const DONUT_SIZE = 132;
const RING_THICKNESS = 18;
const HALF = DONUT_SIZE / 2;

/**
 * Draws a mathematically exact circular arc wedge of `sweepDeg` (0 < sweepDeg <= 180)
 * starting at `startDeg` clockwise from 12 o'clock using pure React Native views.
 */
function ArcSegment({
  startDeg,
  sweepDeg,
  color,
}: {
  startDeg: number;
  sweepDeg: number;
  color: string;
}) {
  return (
    <View
      style={[
        styles.arcOuter,
        { transform: [{ rotate: `${startDeg}deg` }] },
      ]}
      pointerEvents="none">
      {/* Right-half window displays only the rotated arc that crosses into 0°..180° */}
      <View style={styles.rightClip}>
        <View
          style={[
            styles.arcRotator,
            { transform: [{ rotate: `${sweepDeg}deg` }] },
          ]}>
          {/* Left-half clipped full circular border ring */}
          <View style={styles.leftClip}>
            <View style={[styles.fullRing, { borderColor: color }]} />
          </View>
        </View>
      </View>
    </View>
  );
}

export function CategoryDonutChart({ total, slices }: CategoryDonutChartProps) {
  const segments: Array<{ key: string; startDeg: number; sweepDeg: number; color: string }> = [];
  if (total > 0) {
    let cursor = 0;
    for (const slice of slices) {
      const fullSweep = (slice.amount / total) * 360;
      if (fullSweep <= 0.3) continue;
      // Leave a razor-subtle 1.5° gap between segments when multiple exist
      const gap = slices.length > 1 && fullSweep > 4 ? 1.5 : 0;
      const drawable = Math.max(0.5, fullSweep - gap);

      if (drawable > 180) {
        segments.push({
          key: `${slice.id}_a`,
          startDeg: cursor,
          sweepDeg: 180,
          color: slice.color,
        });
        segments.push({
          key: `${slice.id}_b`,
          startDeg: cursor + 180,
          sweepDeg: drawable - 180,
          color: slice.color,
        });
      } else {
        segments.push({
          key: slice.id,
          startDeg: cursor,
          sweepDeg: drawable,
          color: slice.color,
        });
      }
      cursor += fullSweep;
    }
  }

  return (
    <Card rounded="lg" style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Spend by Category</Text>
        <Text style={styles.subtitle}>Top 5 + Others · Share %</Text>
      </View>

      {slices.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>No net category spending recorded yet this month.</Text>
        </View>
      ) : (
        <View style={styles.body}>
          {/* Donut Ring */}
          <View style={styles.donutWrap}>
            <View style={styles.donutTrack} />
            {segments.map((seg) => (
              <ArcSegment
                key={seg.key}
                startDeg={seg.startDeg}
                sweepDeg={seg.sweepDeg}
                color={seg.color}
              />
            ))}
            <View style={styles.donutHole}>
              <Text style={styles.holeLabel}>Net Spend</Text>
              <AmountText value={total} compact style={styles.holeValue} />
            </View>
          </View>

          {/* Compact Legend */}
          <View style={styles.legend}>
            {slices.map((slice) => (
              <View key={slice.id} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: slice.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {slice.name}
                </Text>
                <Text style={styles.legendPct}>{slice.sharePct}%</Text>
              </View>
            ))}
          </View>
        </View>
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
    gap: 2,
  },
  title: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.slate,
  },
  emptyWrap: {
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.caption,
    color: Colors.slateLight,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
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
    paddingHorizontal: 6,
  },
  holeLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  holeValue: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.charcoal,
    marginTop: 1,
  },
  legend: {
    flex: 1,
    gap: 8,
    minWidth: 0,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendName: {
    ...Typography.caption,
    color: Colors.charcoal,
    flex: 1,
  },
  legendPct: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
    minWidth: 32,
    textAlign: 'right',
  },
});
