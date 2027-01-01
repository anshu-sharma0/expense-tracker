import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { triggerLightTap } from '@/utils/haptics';

const TOAST_DURATION_MS = 4000;

export function UndoToast() {
  const { toast, dismissToast, undoLastToast } = useMoney();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;

  const bottomOffset = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 10) + 84;

  return (
    <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="box-none">
      <Animated.View
        entering={FadeInDown.duration(220).springify().damping(18)}
        exiting={FadeOutDown.duration(180)}
        style={styles.pill}
        accessibilityLiveRegion="polite">
        <View style={styles.leftRow}>
          <AppIcon name="checkCircle" size={18} color="#7CE0C3" />
          <Text style={styles.message} numberOfLines={2}>
            {toast.message}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            triggerLightTap();
            undoLastToast();
          }}
          accessibilityRole="button"
          accessibilityLabel="Undo last action"
          hitSlop={8}
          style={({ pressed }) => [styles.undoBtn, pressed && { opacity: 0.72 }]}>
          <Text style={styles.undoText}>{toast.undoLabel ?? 'Undo'}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 999,
  },
  pill: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 12,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
    minWidth: 0,
  },
  message: {
    ...Typography.caption,
    color: Colors.white,
    fontSize: 13.5,
    flex: 1,
  },
  undoBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(198, 161, 91, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(198, 161, 91, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoText: {
    ...Typography.caption,
    fontWeight: '700',
    color: '#F3DFB4',
  },
});
