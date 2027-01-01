import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { useMoney } from '@/store/MoneyContext';
import { CardShadow, Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';

interface ScreenHeaderProps {
  title: string;
  eyebrow?: string;
  showBack?: boolean;
  rightElement?: React.ReactNode;
  showPrivacyToggle?: boolean;
}

export function ScreenHeader({
  title,
  eyebrow,
  showBack = false,
  rightElement,
  showPrivacyToggle = true,
}: ScreenHeaderProps) {
  const { state, toggleHideAmounts } = useMoney();

  return (
    <View style={styles.container}>
      <View style={styles.leftRow}>
        {showBack ? (
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={6}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}>
            <AppIcon name="back" size={20} color={Colors.charcoal} />
          </Pressable>
        ) : null}
        <View style={styles.titleBlock}>
          {eyebrow ? (
            <Text style={styles.eyebrow} numberOfLines={1}>
              {eyebrow}
            </Text>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </View>

      <View style={styles.rightRow}>
        {rightElement}
        {showPrivacyToggle ? (
          <Pressable
            onPress={toggleHideAmounts}
            accessibilityRole="button"
            accessibilityLabel={state.hideAmounts ? 'Show amounts' : 'Hide amounts'}
            accessibilityState={{ checked: state.hideAmounts }}
            hitSlop={6}
            style={({ pressed }) => [
              styles.iconBtn,
              state.hideAmounts && styles.privacyActive,
              pressed && styles.iconBtnPressed,
            ]}>
            <AppIcon
              name={state.hideAmounts ? 'eyeOff' : 'eye'}
              size={20}
              color={state.hideAmounts ? Colors.emerald : Colors.charcoal}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    minHeight: 60,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  title: {
    ...Typography.title,
    color: Colors.charcoal,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginLeft: Spacing.sm,
  },
  iconBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...CardShadow,
  },
  privacyActive: {
    backgroundColor: Colors.emeraldLight,
    borderColor: '#C4DBD4',
  },
  iconBtnPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
