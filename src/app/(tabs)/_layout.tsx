import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { TabRail } from '@/components/TabRail';
import { InRailContext } from '@/hooks/railContext';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 활성: 채워진 아이콘 + Pill 인디케이터 / 비활성: outline + 웜그레이 */
function tabIcon(active: IconName, inactive: IconName, label: string) {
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
          <Text style={[styles.pillLabel, { color }]} numberOfLines={1}>{label}</Text>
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

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // 모바일 Safari 하단 주소창/홈 인디케이터 위에서도 답답하지 않도록 여유 패딩
  const bottom = Math.max(insets.bottom, 10);
  const { split, rail } = useLayoutMode();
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
          height: 58 + bottom,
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
      <Tabs.Screen name="index" options={{ title: '오늘', tabBarIcon: tabIcon('today', 'today-outline', '오늘') }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더', tabBarIcon: tabIcon('calendar', 'calendar-outline', '캘린더') }} />
      <Tabs.Screen name="contribution" options={{ title: '돌봄 흐름', tabBarIcon: tabIcon('pie-chart', 'pie-chart-outline', '돌봄 흐름') }} />
      <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: tabIcon('settings', 'settings-outline', '설정') }} />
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
