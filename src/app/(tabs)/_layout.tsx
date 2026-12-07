import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/theme';

function TabIcon({ e, focused }: { e: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{e}</Text>;
}
const icon = (e: string) => function Icon({ focused }: { focused: boolean }) {
  return <TabIcon e={e} focused={focused} />;
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.sageDark,
        tabBarInactiveTintColor: colors.textSoft,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '오늘', tabBarIcon: icon('🏡') }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="contribution" options={{ title: '돌봄 흐름', tabBarIcon: icon('🌱') }} />
      <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}
