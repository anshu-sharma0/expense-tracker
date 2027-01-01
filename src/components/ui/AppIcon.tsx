import { AndroidSymbol, SFSymbol, SymbolView } from 'expo-symbols';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

import { Colors } from '@/theme/tokens';
import { AppIconName } from '@/types/finance';

type IconSpec = {
  ios: SFSymbol;
  android: AndroidSymbol;
};

const ICON_MAP: Record<AppIconName, IconSpec> = {
  home: { ios: 'house.fill', android: 'home' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  plus: { ios: 'plus', android: 'add' },
  budgets: { ios: 'chart.pie.fill', android: 'pie_chart' },
  more: { ios: 'square.grid.2x2.fill', android: 'grid_view' },
  eye: { ios: 'eye', android: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off' },
  bank: { ios: 'building.columns.fill', android: 'account_balance' },
  wallet: { ios: 'wallet.pass.fill', android: 'account_balance_wallet' },
  card: { ios: 'creditcard.fill', android: 'credit_card' },
  cash: { ios: 'banknote.fill', android: 'payments' },
  category: { ios: 'tag.fill', android: 'category' },
  handshake: { ios: 'person.2.fill', android: 'handshake' },
  repeat: { ios: 'arrow.triangle.2.circlepath', android: 'event_repeat' },
  export: { ios: 'square.and.arrow.up', android: 'ios_share' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  food: { ios: 'fork.knife', android: 'restaurant' },
  coffee: { ios: 'cup.and.saucer.fill', android: 'local_cafe' },
  car: { ios: 'car.fill', android: 'directions_car' },
  fuel: { ios: 'fuelpump.fill', android: 'local_gas_station' },
  shopping: { ios: 'bag.fill', android: 'shopping_bag' },
  groceries: { ios: 'cart.fill', android: 'shopping_cart' },
  homeBill: { ios: 'house.and.flag.fill', android: 'home_work' },
  utility: { ios: 'bolt.fill', android: 'bolt' },
  wifi: { ios: 'wifi', android: 'wifi' },
  health: { ios: 'cross.case.fill', android: 'medical_services' },
  fitness: { ios: 'figure.run', android: 'fitness_center' },
  travel: { ios: 'airplane', android: 'flight' },
  entertainment: { ios: 'film.fill', android: 'movie' },
  education: { ios: 'graduationcap.fill', android: 'school' },
  salary: { ios: 'briefcase.fill', android: 'work' },
  trendingUp: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  trendingDown: { ios: 'chart.line.downtrend.xyaxis', android: 'trending_down' },
  incomeArrow: { ios: 'arrow.down.left', android: 'south_west' },
  expenseArrow: { ios: 'arrow.up.right', android: 'north_east' },
  transfer: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  back: { ios: 'arrow.left', android: 'arrow_back' },
  close: { ios: 'xmark', android: 'close' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  trash: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  search: { ios: 'magnifyingglass', android: 'search' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome' },
  star: { ios: 'star.fill', android: 'star' },
  goal: { ios: 'flag.fill', android: 'flag' },
  savings: { ios: 'banknote.fill', android: 'savings' },
  receipt: { ios: 'doc.text.fill', android: 'receipt_long' },
  tune: { ios: 'slider.horizontal.3', android: 'tune' },
  backspace: { ios: 'delete.left.fill', android: 'backspace' },
  schedule: { ios: 'clock.fill', android: 'schedule' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  shield: { ios: 'shield.fill', android: 'shield' },
  info: { ios: 'info.circle', android: 'info' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  image: { ios: 'photo.fill', android: 'image' },
  split: { ios: 'arrow.triangle.branch', android: 'call_split' },
  calculator: { ios: 'plus.forwardslash.minus', android: 'calculate' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  dateRange: { ios: 'calendar.badge.clock', android: 'date_range' },
};

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function AppIcon({ name, size = 22, color = Colors.charcoal, style }: AppIconProps) {
  const spec = ICON_MAP[name];
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <SymbolView
        name={{ ios: spec.ios, android: spec.android, web: spec.android }}
        size={size}
        tintColor={color}
        resizeMode="scaleAspectFit"
      />
    </View>
  );
}
