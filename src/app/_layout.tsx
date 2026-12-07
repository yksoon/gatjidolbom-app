import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useApp } from '@/store/useApp';

export default function RootLayout() {
  const init = useApp((s) => s.init);
  useEffect(() => {
    void init();
  }, [init]);
  return (
    <SafeAreaProvider>
      {/* Edge-to-Edge: 배경색을 강제하지 않고 아이콘 스타일만 지정 */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}
