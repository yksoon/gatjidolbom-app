import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BootSplash } from '@/components/BootSplash';
import { attachAutoRefresh } from '@/lib/autoRefresh';
import { attachRealtimeLifecycle } from '@/lib/realtimeLifecycle';
import { dateKey } from '@/domain/kst';
import { resolveRoute } from '@/lib/routeGuard';
import { configureNotifications } from '@/native/push';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { usePush } from '@/store/usePush';
import { useToday } from '@/store/useToday';
import { useTheme, useThemeStore } from '@/theme';

/** 세션/데모/공간 유무에 따른 리다이렉트. */
function useRouteGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const welcomeSeen = useAuth((s) => s.welcomeSeen);
  useEffect(() => {
    const to = resolveRoute({ status, hasSpace, pathname, welcomeSeen });
    if (to && to !== pathname) router.replace(to as never);
  }, [status, hasSpace, welcomeSeen, pathname, router]);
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
    // 15초 넘게 백그라운드면 채널 해제, 복귀 시 재구독 + silent refresh. 정리 시 타이머·채널 모두 해제.
    return attachRealtimeLifecycle({
      start: () => useApp.getState().startRealtime(),
      stop: () => useApp.getState().stopRealtime(),
      refresh: () => useApp.getState().resync(),
    });
  }, [live]);
}

/** 날짜 변경·포그라운드 복귀·5분 주기 자동 새로고침 (LocalMock 포함, 요청 없음). 조건이 꺼지면 해제. */
function useAutoRefresh() {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const ready = useApp((s) => s.ready);
  const live = status === 'authed' && hasSpace === true && ready;
  useEffect(() => {
    if (!live) return;
    useToday.getState().setTodayKey(dateKey(new Date()));
    return attachAutoRefresh({
      refresh: () => useApp.getState().resync(),
      onDayChange: (k) => useToday.getState().setTodayKey(k),
    });
  }, [live]);
}

/** 로그인 + 공간 준비 후: 알림 권한 상태 확인·(허용 시) 토큰 갱신·설정 로드. 권한 팝업은 여기서 띄우지 않는다(설명 카드에서만). */
function usePushSync() {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const userId = useAuth((s) => s.userId);
  const ready = useApp((s) => s.ready);
  const repoKind = useApp((s) => s.repoKind);
  useEffect(() => {
    configureNotifications();
  }, []);
  useEffect(() => {
    if (status === 'authed' && hasSpace === true && ready && repoKind === 'supabase' && userId) void usePush.getState().sync(userId);
  }, [status, hasSpace, ready, repoKind, userId]);
}

/** 앱이 다시 켜지거나 네트워크가 돌아오면, 오프라인이라 미뤄 둔 세션 검증을 다시 한다. */
function useSessionRevalidate() {
  useEffect(() => {
    const run = () => void useAuth.getState().revalidateIfNeeded();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    const w = Platform.OS === 'web' ? (globalThis as unknown as { addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void }) : null;
    w?.addEventListener?.('online', run);
    return () => {
      sub.remove();
      w?.removeEventListener?.('online', run);
    };
  }, []);
}

export default function RootLayout() {
  const bootstrap = useAuth((s) => s.bootstrap);
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const returning = useAuth((s) => s.returning);
  const { statusBarStyle, colors } = useTheme();
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const bootReady = status !== 'loading' && !(status === 'authed' && hasSpace === null);
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);
  useEffect(() => {
    void hydrateTheme();
  }, [hydrateTheme]);
  useRouteGuard();
  useRealtimeSync();
  useAutoRefresh();
  usePushSync();
  useSessionRevalidate();
  return (
    <SafeAreaProvider>
      {/* Edge-to-Edge: 배경색은 강제하지 않고 글자색(style)만 테마에 맞춘다 */}
      <StatusBar style={statusBarStyle} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <BootSplash ready={bootReady} returning={returning} />
    </SafeAreaProvider>
  );
}
