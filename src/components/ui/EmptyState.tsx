import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { PillButton } from '@/components/ui/PillButton';
import { Colors, Radius, Spacing, Typography } from '@/theme/tokens';
import { AppIconName } from '@/types/finance';

interface EmptyStateProps {
  icon: AppIconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWell}>
        <AppIcon name={icon} size={26} color={Colors.goldDark} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <PillButton label={actionLabel} onPress={onAction} variant="ghost" style={styles.cta} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xs,
  },
  iconWell: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    ...Typography.subheading,
    color: Colors.charcoal,
    textAlign: 'center',
  },
  description: {
    ...Typography.body,
    color: Colors.slate,
    textAlign: 'center',
    maxWidth: 280,
  },
  cta: {
    marginTop: Spacing.sm,
  },
});
