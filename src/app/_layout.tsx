import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { resolveRoute } from '@/lib/routeGuard';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';

/** 세션/데모/공간 유무에 따른 리다이렉트. */
function useRouteGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  useEffect(() => {
    const to = resolveRoute({ status, hasSpace, pathname });
    if (to && to !== pathname) router.replace(to as never);
  }, [status, hasSpace, pathname, router]);
}

/** 로그인된 Supabase 모드에서만 Realtime 구독. 로그아웃·화면 이탈 시 해제, 앱이 다시 활성화되면 재로드. */
function useRealtimeSync() {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const ready = useApp((s) => s.ready);
  const repoKind = useApp((s) => s.repoKind);
  const live = status === 'authed' && hasSpace === true && ready && repoKind === 'supabase';
  useEffect(() => {
    if (!live) return;
    void useApp.getState().startRealtime();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void useApp.getState().resync();
    });
    return () => {
      sub.remove();
      useApp.getState().stopRealtime();
    };
  }, [live]);
}

export default function RootLayout() {
  const bootstrap = useAuth((s) => s.bootstrap);
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);
  useRouteGuard();
  useRealtimeSync();
  return (
    <SafeAreaProvider>
      {/* Edge-to-Edge: 배경색을 강제하지 않고 아이콘 스타일만 지정 */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}
