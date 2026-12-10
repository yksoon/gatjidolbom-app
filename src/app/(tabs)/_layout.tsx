import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 활성: 채워진 아이콘 + Pill 인디케이터 / 비활성: outline + 웜그레이 */
function tabIcon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const color = focused ? colors.primary : colors.warmGray;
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
  const { split } = useLayoutMode();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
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
        tabBarLabelPosition: split ? 'beside-icon' : 'below-icon',
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11, marginTop: 2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '오늘', tabBarIcon: tabIcon('today', 'today-outline') }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더', tabBarIcon: tabIcon('calendar', 'calendar-outline') }} />
      <Tabs.Screen name="contribution" options={{ title: '돌봄 흐름', tabBarIcon: tabIcon('pie-chart', 'pie-chart-outline') }} />
      <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: tabIcon('settings', 'settings-outline') }} />
    </Tabs>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: colors.sageSoft },
});
