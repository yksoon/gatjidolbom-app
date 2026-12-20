import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { TabRail } from '@/components/TabRail';
import { TabBadge } from '@/components/TabBadge';
import { useTodayTabBadge } from '@/hooks/useTodayTabBadge';
import { InRailContext } from '@/hooks/railContext';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 활성: 채워진 아이콘 + Pill 인디케이터 / 비활성: outline + 웜그레이 */
function tabIcon(active: IconName, inactive: IconName, label: string, badge?: number) {
  return function TabIcon({ focused }: { focused: boolean }) {
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const { split } = useLayoutMode();
    const color = focused ? colors.primary : colors.warmGray;
    if (split) {
      // 분할(가로): 라벨 옆 배치. pill 이 아이콘+라벨을 함께 감싼다(라벨은 여기서 직접 그린다).
      return (
        <View style={[styles.pillWide, focused && styles.pillOn]}>
          <Ionicons name={focused ? active : inactive} size={20} color={color} />
          <Text style={[styles.pillLabel, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{label}</Text>
          <TabBadge count={badge} testID="pill-badge-index" />
        </View>
      );
    }
    return (
      <View style={[styles.pill, focused && styles.pillOn]}>
        <Ionicons name={focused ? active : inactive} size={22} color={color} />
      </View>
    );
  };
}

/** 하단 탭 라벨: 한 줄 고정, 긴 언어(es 'Registro de cuidados' 등)는 글자를 최대 80%까지 줄여 잘림 방지(탭 라벨만). */
function tabLabel(label: string) {
  return function TabLabel({ color }: { color: import("react-native").ColorValue }) {
    return (
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={{ color, fontWeight: '700', fontSize: 11, marginTop: 2, textAlign: 'center', maxWidth: '100%' }}
      >
        {label}
      </Text>
    );
  };
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // 모바일 Safari 하단 주소창/홈 인디케이터 위에서도 답답하지 않도록 여유 패딩
  const bottom = Math.max(insets.bottom, 10);
  const { split, rail } = useLayoutMode();
  const todayBadge = useTodayTabBadge();
  const nativeBadge = split && !rail ? undefined : todayBadge; // 분할 pill 은 직접 그리고, 레일은 TabRail 이 options.tabBarBadge 를 읽어 그린다
  const todayLabel = todayBadge ? t('tabs.todayBadgeA11y', { count: todayBadge }) : t('tabs.today');
  const railOptions = rail ? { tabBarPosition: 'right' as const } : {};
  return (
    <InRailContext.Provider value={rail}>
    <Tabs
      tabBar={rail ? (props) => <TabRail {...props} /> : undefined}
      screenOptions={{
        headerShown: false,
        ...railOptions,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.warmGray,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 66 + bottom,
          paddingTop: 6,
          paddingBottom: bottom,
        },
        tabBarItemStyle: { minHeight: 48 },
        tabBarLabelPosition: rail || split ? 'beside-icon' : 'below-icon',
        // 분할: 라벨은 아이콘 pill 안에서 그리므로 기본 라벨을 끄고 아이콘 영역을 pill 폭으로 넓힌다.
        tabBarShowLabel: !split,
        tabBarIconStyle: split ? { width: 132, height: 34 } : undefined,
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11, marginTop: 2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarLabel: tabLabel(t('tabs.today')), tabBarIcon: tabIcon('today', 'today-outline', t('tabs.today'), todayBadge), tabBarBadge: nativeBadge, tabBarBadgeStyle: { backgroundColor: colors.coralDark, color: colors.onCoral, fontWeight: '800', fontSize: 11 }, tabBarAccessibilityLabel: todayLabel }} />
      <Tabs.Screen name="calendar" options={{ title: t('tabs.todo'), tabBarLabel: tabLabel(t('tabs.todo')), tabBarIcon: tabIcon('checkbox', 'checkbox-outline', t('tabs.todo')) }} />
      <Tabs.Screen name="records" options={{ title: t('tabs.records'), tabBarLabel: tabLabel(t('tabs.records')), tabBarIcon: tabIcon('list', 'list-outline', t('tabs.records')) }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarLabel: tabLabel(t('tabs.settings')), tabBarIcon: tabIcon('settings', 'settings-outline', t('tabs.settings')) }} />
    </Tabs>
    </InRailContext.Provider>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillWide: { width: 132, height: 34, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pillLabel: { fontWeight: '700', fontSize: 13 },
  pillOn: { backgroundColor: colors.sageSoft },
});
