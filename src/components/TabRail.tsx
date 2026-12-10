import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RAIL_MIN_WIDTH, RAIL_TOP_RESERVE } from '@/theme/layout';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
interface RailTabProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; tabBarIcon?: unknown } }>;
  /** expo-router 커스텀 tabBar 가 넘기는 값(react-navigation 의 navigation 객체가 아님). */
  emitter: { emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean } };
  navigateToTab: (routeKey: string) => void;
}

export const RAIL_ICONS: Record<string, [IconName, IconName]> = {
  index: ['today', 'today-outline'],
  calendar: ['calendar', 'calendar-outline'],
  contribution: ['pie-chart', 'pie-chart-outline'],
  settings: ['settings', 'settings-outline'],
};

/** 오른쪽 상태 열 아래 세로 탭 레일(상단 RAIL_TOP_RESERVE 비움). */
export function TabRail({ state, descriptors, emitter, navigateToTab }: RailTabProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const width = Math.max(insets.right, RAIL_MIN_WIDTH);
  return (
    <View testID="tab-rail" accessibilityRole="tablist" style={[styles.rail, { width, paddingTop: RAIL_TOP_RESERVE }]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const icons = RAIL_ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
        const color = focused ? colors.primary : colors.warmGray;
        const label = descriptors[route.key]?.options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            testID={`rail-tab-${route.name}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={[styles.item, focused && styles.itemOn]}
          >
            <Ionicons name={focused ? icons[0] : icons[1]} size={22} color={color} />
            <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  rail: { backgroundColor: colors.bg, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border, alignItems: 'stretch' },
  item: { height: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  itemOn: { backgroundColor: colors.sageSoft },
  label: { fontWeight: '700', fontSize: 10 },
});
