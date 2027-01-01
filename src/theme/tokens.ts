import { Platform, ViewStyle } from 'react-native';

export const Colors = {
  // Core Luxury Light Palette
  background: '#FAF9F6',      // Soft Ivory / Warm Off-White
  surface: '#FFFFFF',         // Pure White cards
  surfaceMuted: '#F3F0EA',    // Warm tinted wells / pills
  border: '#EFECE6',          // Gentle hairline border
  borderStrong: '#E2DDD3',    // Slightly firmer border for inputs/dividers

  // Accents
  emerald: '#0F5C4D',         // Positive / income / primary actions
  emeraldLight: '#E7F1EE',    // Soft emerald pill tint
  emeraldDark: '#0A4338',     // Pressed emerald state

  terracotta: '#C85A4A',      // Expense / alerts
  terracottaLight: '#F9ECEA', // Soft terracotta pill tint

  gold: '#C6A15B',            // Soft Champagne Gold for luxury highlights & goals
  goldLight: '#F8F2E4',       // Soft champagne tint
  goldDark: '#9B7A3B',        // Higher-contrast gold text on light surfaces

  // Neutrals
  charcoal: '#1E201E',        // Primary text
  slate: '#6E736E',           // Secondary text
  slateLight: '#9A9F99',      // Tertiary / placeholder text
  white: '#FFFFFF',
  overlay: 'rgba(30, 32, 30, 0.36)',
} as const;

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const TouchTarget = {
  min: 48,
} as const;

export const Typography = {
  hero: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700' as const,
    letterSpacing: -0.8,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  heading: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '600' as const,
    letterSpacing: -0.25,
  },
  subheading: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
    letterSpacing: -0.1,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  micro: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
  },
} as const;

export const CardShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#2B261E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
  },
  android: {
    elevation: 2,
    shadowColor: '#2B261E',
  },
  web: {
    boxShadow: '0px 6px 20px rgba(43, 38, 30, 0.05)',
  },
  default: {},
});

export const FloatingShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#0F5C4D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
  },
  android: {
    elevation: 6,
    shadowColor: '#0F5C4D',
  },
  web: {
    boxShadow: '0px 8px 22px rgba(15, 92, 77, 0.26)',
  },
  default: {},
});

export const TabBarShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#1E201E',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  android: {
    elevation: 10,
    shadowColor: '#1E201E',
  },
  web: {
    boxShadow: '0px -4px 20px rgba(30, 32, 30, 0.06)',
  },
  default: {},
});
