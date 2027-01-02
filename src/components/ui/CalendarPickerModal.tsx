import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { CALENDAR_WEEKDAYS, buildMonthCells } from '@/utils/calendar';
import { addDays, formatMonthLabel, parseDateKey, toDateKey } from '@/utils/format';
import { triggerLightTap } from '@/utils/haptics';

interface CalendarPickerModalProps {
  visible: boolean;
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
  title?: string;
  maxDate?: string; // YYYY-MM-DD
  minDate?: string; // YYYY-MM-DD
}

/**
 * Reusable calendar date picker modal built on ModalSheet and shared calendar grid math.
 */
export function CalendarPickerModal({
  visible,
  selectedDate,
  onSelectDate,
  onClose,
  title = 'Select Date',
  maxDate,
  minDate,
}: CalendarPickerModalProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const yesterdayKey = toDateKey(addDays(today, -1));
  const twoDaysAgoKey = toDateKey(addDays(today, -2));

  const initialDate = useMemo(() => parseDateKey(selectedDate || todayKey), [selectedDate, todayKey]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [prevVisible, setPrevVisible] = useState(visible);

  // Sync displayed month whenever the modal opens without useEffect cascading renders
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      const anchor = parseDateKey(selectedDate || todayKey);
      setViewYear(anchor.getFullYear());
      setViewMonth(anchor.getMonth());
    }
  }

  const cells = useMemo(() => buildMonthCells(viewYear, viewMonth), [viewYear, viewMonth]);

  const isDisabled = (dateKey: string): boolean => {
    if (maxDate && dateKey > maxDate) return true;
    if (minDate && dateKey < minDate) return true;
    return false;
  };

  const canGoNextMonth = useMemo(() => {
    if (!maxDate) return true;
    const nextStart = toDateKey(new Date(viewYear, viewMonth + 1, 1));
    return nextStart <= maxDate;
  }, [maxDate, viewYear, viewMonth]);

  const canGoPrevMonth = useMemo(() => {
    if (!minDate) return true;
    const prevEnd = toDateKey(new Date(viewYear, viewMonth, 0));
    return prevEnd >= minDate;
  }, [minDate, viewYear, viewMonth]);

  const changeMonth = (delta: number) => {
    if (delta > 0 && !canGoNextMonth) return;
    if (delta < 0 && !canGoPrevMonth) return;
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const pickDate = (dateKey: string) => {
    if (isDisabled(dateKey)) return;
    triggerLightTap();
    onSelectDate(dateKey);
    onClose();
  };

  const shortcuts = [
    { label: 'Today', dateKey: todayKey },
    { label: 'Yesterday', dateKey: yesterdayKey },
    { label: '2 days ago', dateKey: twoDaysAgoKey },
  ];

  return (
    <ModalSheet visible={visible} onClose={onClose} title={title} scrollable={false}>
      {/* Quick Shortcut Pills */}
      <View style={styles.shortcutRow}>
        {shortcuts.map((sc) => {
          const active = selectedDate === sc.dateKey;
          const disabled = isDisabled(sc.dateKey);
          return (
            <Pressable
              key={sc.label}
              disabled={disabled}
              onPress={() => pickDate(sc.dateKey)}
              style={[
                styles.shortcutChip,
                active && styles.shortcutChipActive,
                disabled && styles.shortcutChipDisabled,
              ]}>
              <Text
                style={[
                  styles.shortcutText,
                  active && styles.shortcutTextActive,
                  disabled && { color: Colors.slateLight },
                ]}>
                {sc.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Month Switcher */}
      <View style={styles.monthHeader}>
        <Pressable
          onPress={() => changeMonth(-1)}
          disabled={!canGoPrevMonth}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={8}
          style={[styles.navBtn, !canGoPrevMonth && styles.navBtnDisabled]}>
          <AppIcon
            name="chevronLeft"
            size={18}
            color={canGoPrevMonth ? Colors.charcoal : Colors.slateLight}
          />
        </Pressable>

        <Text style={styles.monthTitle}>{formatMonthLabel(viewYear, viewMonth)}</Text>

        <Pressable
          onPress={() => changeMonth(1)}
          disabled={!canGoNextMonth}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={8}
          style={[styles.navBtn, !canGoNextMonth && styles.navBtnDisabled]}>
          <AppIcon
            name="chevronRight"
            size={18}
            color={canGoNextMonth ? Colors.charcoal : Colors.slateLight}
          />
        </Pressable>
      </View>

      {/* Weekday Row */}
      <View style={styles.weekdayRow}>
        {CALENDAR_WEEKDAYS.map((w, idx) => (
          <View key={idx} style={styles.cellWrap}>
            <Text style={styles.weekday}>{w}</Text>
          </View>
        ))}
      </View>

      {/* Days Grid */}
      <View style={styles.grid}>
        {cells.map((cell) => {
          if (!cell.day || !cell.dateKey) {
            return <View key={cell.key} style={styles.cellWrap} />;
          }
          const disabled = isDisabled(cell.dateKey);
          const isSelected = selectedDate === cell.dateKey;
          const isToday = todayKey === cell.dateKey;

          return (
            <View key={cell.key} style={styles.cellWrap}>
              <Pressable
                disabled={disabled}
                onPress={() => pickDate(cell.dateKey!)}
                accessibilityRole="button"
                accessibilityLabel={cell.dateKey}
                accessibilityState={{ selected: isSelected, disabled }}
                style={({ pressed }) => [
                  styles.dayCell,
                  isToday && !isSelected && styles.todayCell,
                  isSelected && styles.selectedCell,
                  disabled && styles.disabledCell,
                  pressed && !disabled && { opacity: 0.72 },
                ]}>
                <Text
                  style={[
                    styles.dayText,
                    isToday && !isSelected && styles.todayText,
                    isSelected && styles.selectedText,
                    disabled && styles.disabledText,
                  ]}>
                  {cell.day}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  shortcutRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  shortcutChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutChipActive: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  shortcutChipDisabled: {
    opacity: 0.45,
  },
  shortcutText: {
    ...Typography.micro,
    color: Colors.charcoal,
  },
  shortcutTextActive: {
    color: Colors.white,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  monthTitle: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: Spacing.xs,
  },
  cellWrap: {
    width: '14.2857%',
    alignItems: 'center',
    marginVertical: 2,
  },
  weekday: {
    ...Typography.micro,
    color: Colors.slateLight,
  },
  dayCell: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCell: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1,
    borderColor: '#C5DDD6',
  },
  selectedCell: {
    backgroundColor: Colors.emerald,
  },
  disabledCell: {
    opacity: 0.3,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.charcoal,
    fontVariant: ['tabular-nums'],
  },
  todayText: {
    color: Colors.emerald,
    fontWeight: '700',
  },
  selectedText: {
    color: Colors.white,
    fontWeight: '700',
  },
  disabledText: {
    color: Colors.slateLight,
  },
});
