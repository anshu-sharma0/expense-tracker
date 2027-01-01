import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { AppIconName } from '@/types/finance';

interface PillButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
  icon?: AppIconName;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function PillButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  fullWidth = false,
  style,
}: PillButtonProps) {
  const textColor =
    variant === 'primary' || variant === 'danger'
      ? Colors.white
      : variant === 'gold'
        ? Colors.charcoal
        : Colors.charcoal;

  const iconColor = variant === 'secondary' || variant === 'ghost' ? Colors.emerald : textColor;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'gold' && styles.gold,
        variant === 'danger' && styles.danger,
        variant === 'ghost' && styles.ghost,
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}>
      {icon ? <AppIcon name={icon} size={18} color={iconColor} /> : null}
      <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: Colors.emerald,
  },
  secondary: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  gold: {
    backgroundColor: Colors.gold,
  },
  danger: {
    backgroundColor: Colors.terracotta,
  },
  ghost: {
    backgroundColor: Colors.emeraldLight,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  label: {
    ...Typography.subheading,
    fontSize: 15,
  },
});
