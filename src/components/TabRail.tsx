import React from 'react';
import { Pressable, useWindowDimensions, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RAIL_BOTTOM_MIN, RAIL_MIN_WIDTH, RAIL_TOP_RESERVE, layoutModeFor } from '@/theme/layout';
import { TabBadge } from './TabBadge';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
interface RailTabProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; tabBarIcon?: unknown; tabBarBadge?: number | string; tabBarAccessibilityLabel?: string } }>;
  /** expo-router 커스텀 tabBar 가 넘기는 값(react-navigation 의 navigation 객체가 아님). */
  emitter: { emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean } };
  navigateToTab: (routeKey: string) => void;
}

export const RAIL_ICONS: Record<string, [IconName, IconName]> = {
  index: ['today', 'today-outline'],
  calendar: ['checkbox', 'checkbox-outline'],
  records: ['list', 'list-outline'],
  settings: ['settings', 'settings-outline'],
};

/** 오른쪽 상태 열 아래 세로 탭 레일(상단 RAIL_TOP_RESERVE 비움). */
export function TabRail({ state, descriptors, emitter, navigateToTab }: RailTabProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const width = Math.max(insets.right, RAIL_MIN_WIDTH);
  // 분할이 아닌 좁은 창(Duo 외부 세로 등)은 상태 열이 길어 탭을 아래로 내리고, 오른쪽 아래 모서리 곡선을 피한다.
  const bottomAlign = !layoutModeFor(winW, winH).split;
  const railPad = bottomAlign
    ? { paddingBottom: Math.max(insets.bottom, RAIL_BOTTOM_MIN), justifyContent: 'flex-end' as const }
    : { paddingTop: RAIL_TOP_RESERVE };
  return (
    <View testID="tab-rail" accessibilityRole="tablist" style={[styles.rail, { width }, railPad]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const icons = RAIL_ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
        const color = focused ? colors.primary : colors.warmGray;
        const label = descriptors[route.key]?.options.title ?? route.name;
        const opt = descriptors[route.key]?.options;
        const badge = typeof opt?.tabBarBadge === 'number' ? opt.tabBarBadge : undefined;
        return (
          <Pressable
            key={route.key}
            testID={`rail-tab-${route.name}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={opt?.tabBarAccessibilityLabel ?? label}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={[styles.item, focused && styles.itemOn]}
          >
            <View>
              <Ionicons name={focused ? icons[0] : icons[1]} size={22} color={color} />
              {route.name === 'index' && badge ? <View style={styles.badgePos}><TabBadge count={badge} testID="rail-badge-index" /></View> : null}
            </View>
            <Text style={[styles.label, { color }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  rail: { backgroundColor: colors.bg, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border, alignItems: 'stretch' },
  item: { height: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  badgePos: { position: 'absolute', top: -6, left: 12 },
  itemOn: { backgroundColor: colors.sageSoft },
  label: { fontWeight: '700', fontSize: 10, lineHeight: 12, textAlign: 'center', maxWidth: '100%', paddingHorizontal: 2 },
});
