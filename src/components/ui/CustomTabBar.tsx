import { router } from 'expo-router';
import { BottomTabBarProps } from 'expo-router/js-tabs';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { AppIcon } from '@/components/ui/AppIcon';
import { Colors, FloatingShadow, Radius, Spacing, TabBarShadow, TouchTarget } from '@/theme/tokens';
import type { AppIconName } from '@/types/finance';
import { triggerLightTap, triggerMediumTap } from '@/utils/haptics';

const TAB_CONFIG: Record<string, { label: string; icon: AppIconName }> = {
  index: { label: 'Home', icon: 'home' },
  activity: { label: 'Activity', icon: 'calendar' },
  budgets: { label: 'Budgets', icon: 'budgets' },
  more: { label: 'More', icon: 'more' },
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function CustomTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 10);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const fabScale = useSharedValue(1);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const handleFabPressIn = () => {
    fabScale.set(withSpring(0.9, { damping: 14, stiffness: 320 }));
  };

  const handleFabPressOut = () => {
    fabScale.set(withSpring(1, { damping: 12, stiffness: 260 }));
  };

  if (keyboardVisible) {
    return null;
  }

  const handleFabPress = () => {
    triggerMediumTap();
    router.push('/quick-add');
  };

  const renderTab = (routeIndex: number) => {
    const route = state.routes[routeIndex];
    if (!route) return null;
    const config = TAB_CONFIG[route.name];
    if (!config) return null;

    const isFocused = state.index === routeIndex;
    const { options } = descriptors[route.key];

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        triggerLightTap();
        navigateToTab(route.key);
      }
    };

    const color = isFocused ? Colors.emerald : Colors.slate;

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={options.tabBarAccessibilityLabel ?? config.label}
        onPress={onPress}
        style={({ pressed }) => [styles.tabButton, pressed && { opacity: 0.72 }]}>
        <View style={[styles.iconWrap, isFocused && styles.iconWrapActive]}>
          <AppIcon name={config.icon} size={21} color={color} />
        </View>
        <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]} numberOfLines={1}>
          {config.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.outer, { paddingBottom: bottomPadding }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {renderTab(0)}
        {renderTab(1)}

        {/* Central Raised Floating Quick-Add Slot with Spring Animation & Haptics */}
        <View style={styles.fabSlot}>
          <AnimatedPressable
            onPress={handleFabPress}
            onPressIn={handleFabPressIn}
            onPressOut={handleFabPressOut}
            accessibilityRole="button"
            accessibilityLabel="Quick add transaction"
            style={[styles.fab, fabAnimatedStyle]}>
            <AppIcon name="plus" size={28} color={Colors.white} />
          </AnimatedPressable>
        </View>

        {renderTab(2)}
        {renderTab(3)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 6,
    ...TabBarShadow,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.xs,
    minHeight: 58,
  },
  tabButton: {
    flex: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  iconWrap: {
    width: 40,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: Colors.emeraldLight,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.slate,
  },
  tabLabelActive: {
    color: Colors.emerald,
    fontWeight: '700',
  },
  fabSlot: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.emerald,
    borderWidth: 4,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -30,
    ...FloatingShadow,
  },
});
