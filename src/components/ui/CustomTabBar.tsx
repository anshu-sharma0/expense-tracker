import { router } from 'expo-router';
import { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { Colors, FloatingShadow, Radius, Spacing, TabBarShadow, TouchTarget } from '@/theme/tokens';
import { AppIconName } from '@/types/finance';

const TAB_CONFIG: Record<string, { label: string; icon: AppIconName }> = {
  index: { label: 'Home', icon: 'home' },
  activity: { label: 'Activity', icon: 'calendar' },
  budgets: { label: 'Budgets', icon: 'budgets' },
  more: { label: 'More', icon: 'more' },
};

export function CustomTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 10);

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
        style={({ pressed }) => [styles.tabButton, pressed && { opacity: 0.7 }]}>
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

        {/* Central Raised Floating Quick-Add Slot */}
        <View style={styles.fabSlot}>
          <Pressable
            onPress={() => router.push('/quick-add')}
            accessibilityRole="button"
            accessibilityLabel="Quick add transaction"
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
            <AppIcon name="plus" size={28} color={Colors.white} />
          </Pressable>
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
  fabPressed: {
    backgroundColor: Colors.emeraldDark,
    transform: [{ scale: 0.94 }],
  },
});
