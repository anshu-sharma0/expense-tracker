import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { CardShadow, Colors, Radius, Spacing } from '@/theme/tokens';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  tone?: 'white' | 'emerald' | 'gold' | 'muted';
  rounded?: 'md' | 'lg' | 'xl';
}

export function Card({
  children,
  style,
  padded = true,
  tone = 'white',
  rounded = 'lg',
}: CardProps) {
  return (
    <View
      style={[
        styles.base,
        tone === 'emerald' && styles.emerald,
        tone === 'gold' && styles.gold,
        tone === 'muted' && styles.muted,
        rounded === 'md' && { borderRadius: Radius.md },
        rounded === 'lg' && { borderRadius: Radius.lg },
        rounded === 'xl' && { borderRadius: Radius.xl },
        padded && styles.padded,
        tone !== 'muted' && CardShadow,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  padded: {
    padding: Spacing.lg,
  },
  emerald: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emeraldDark,
  },
  gold: {
    backgroundColor: Colors.goldLight,
    borderColor: '#E9DCC0',
  },
  muted: {
    backgroundColor: Colors.surfaceMuted,
    borderColor: Colors.border,
  },
});
