import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';

interface FormInputProps extends TextInputProps {
  label?: string;
  prefix?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Consistent styled form input with subtle emerald focus state.
 */
export function FormInput({
  label,
  prefix,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: FormInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.field, focused && styles.fieldFocused]}>
        {prefix ? <Text style={[styles.prefix, focused && styles.prefixFocused]}>{prefix}</Text> : null}
        <TextInput
          placeholderTextColor={Colors.slateLight}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 5,
  },
  label: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
    letterSpacing: 0.45,
    marginLeft: 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.min + 2,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  fieldFocused: {
    borderColor: Colors.emerald,
    backgroundColor: Colors.surface,
  },
  prefix: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.slate,
  },
  prefixFocused: {
    color: Colors.emerald,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    color: Colors.charcoal,
    paddingVertical: 11,
  },
});
