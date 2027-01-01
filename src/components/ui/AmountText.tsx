import React from 'react';
import { StyleProp, StyleSheet, Text, TextProps, TextStyle } from 'react-native';

import { useMoney } from '@/store/MoneyContext';
import { formatCurrency } from '@/utils/format';

interface AmountTextProps extends TextProps {
  value: number;
  signed?: boolean;
  compact?: boolean;
  decimals?: boolean;
  style?: StyleProp<TextStyle>;
  forceVisible?: boolean;
}

export function AmountText({
  value,
  signed = false,
  compact = false,
  decimals,
  style,
  forceVisible = false,
  ...rest
}: AmountTextProps) {
  const { state } = useMoney();
  const text = formatCurrency(value, state.currency, {
    hide: !forceVisible && state.hideAmounts,
    signed,
    compact,
    decimals,
  });

  return (
    <Text style={[styles.tabular, style]} {...rest}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
