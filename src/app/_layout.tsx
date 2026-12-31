import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import { readSimInsets } from '@/lib/simInsets';
import { BootSplash } from '@/components/BootSplash';
import { attachAutoRefresh } from '@/lib/autoRefresh';
import { attachAppBadge } from '@/lib/appBadge';
import { badgeCount, badgeSteps } from '@/domain/badge';
import { completedItemIds } from '@/domain/today';
import { clearAppBadge, dismissStaleNotifications, scheduleBadgeReset, scheduleBadgeSteps, setAppBadge } from '@/native/badge';
import { useBadgePref } from '@/store/useBadgePref';
import { attachRealtimeLifecycle } from '@/lib/realtimeLifecycle';
import { dateKey, timeLabel } from '@/domain/kst';
import { resolveRoute } from '@/lib/routeGuard';
import { useOrientationPolicy } from '@/hooks/useOrientationPolicy';
import { useLayoutDiagnostics } from '@/hooks/useLayoutMode';
import { logAppDiagnostics } from '@/lib/diagnostics';
import { configureNotifications, registerScheduleActions } from '@/native/push';
import { scheduleActionsTogether } from '@/lib/scheduleActions';
import '@/native/notificationResponse'; // 알림 응답 리스너(모듈 최상위 1회 등록)
import '@/native/shortcutResponse'; // 앱 아이콘 바로가기 선택 처리(모듈 최상위 1회 등록)
import { useApp } from '@/store/useApp';
import { useAdConsent } from '@/store/useAdConsent';
import { useAuth } from '@/store/useAuth';
import { usePush } from '@/store/usePush';
import { useToday } from '@/store/useToday';
import { useWidgetSync } from '@/hooks/useWidgetSync';
import { useQuickActionsSync } from '@/hooks/useQuickActionsSync';
import { useTheme, useThemeStore } from '@/theme';
import { applyLanguagePref, currentLocale, i18n, syncLanguageWithDevice } from '@/i18n';
import { useLanguageStore } from '@/i18n/languagePref';
import { usePendingInvite } from '@/lib/pendingInvite';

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
      onDayChange: (k) => { useToday.getState().setTodayKey(k); void useApp.getState().ensureLogDays([k], { watch: false }); },
    });
  }, [live]);
}

/** 앱 아이콘 뱃지 = 시작 시각이 지났는데 아직 완료 안 한 오늘 일정 수(자정까지 유지). 스케줄·로그·날짜 변경 시 재계산, 앱이 켜져 있는 동안 60초마다 시각 경과 반영. 설정에서 끄면 0 + 예약 취소. */
function useAppBadge() {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const ready = useApp((s) => s.ready);
  const prefEnabled = useBadgePref((s) => s.enabled);
  const prefHydrated = useBadgePref((s) => s.hydrated);
  const live = status === 'authed' && hasSpace === true && ready;
  useEffect(() => {
    void useBadgePref.getState().hydrate();
  }, []);
  useEffect(() => {
    if (!prefHydrated) return;
    if (!live || !prefEnabled) {
      void clearAppBadge();
      return;
    }
    const snap = () => {
      const { schedule = [], logs = [], logDays } = useApp.getState();
      const now = new Date();
      const key = dateKey(now);
      // 오늘 기록이 로드('ready')되기 전에는 미완료 수를 계산하지 않는다(실제보다 크게 보이는 것 방지).
      const ready = logDays?.[key] === 'ready';
      return { schedule: ready ? schedule : [], logs, key, hhmm: timeLabel(now) };
    };
    const b = attachAppBadge({
      getCount: () => {
        const c = snap();
        return badgeCount(c.schedule, c.logs, c.key, c.hhmm);
      },
      getSig: () => {
        const c = snap();
        return JSON.stringify(badgeSteps(c.schedule, c.logs, c.key, c.hhmm));
      },
      apply: async (n) => {
        const c = snap();
        const steps = badgeSteps(c.schedule, c.logs, c.key, c.hhmm);
        await setAppBadge(n);
        await scheduleBadgeSteps(steps);
        await scheduleBadgeReset(Math.max(n, steps[steps.length - 1]?.count ?? 0));
        await dismissStaleNotifications(completedItemIds(c.logs, c.key), c.key);
      },
    });
    const u1 = useApp.subscribe(() => b.update());
    const u2 = useToday.subscribe(() => b.update());
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const start = () => {
      stop();
      timer = setInterval(() => b.update(), 60_000);
    };
    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
      u1();
      u2();
      b.detach();
    };
  }, [live, prefEnabled, prefHydrated]);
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
  // 알림 버튼: 본인 외 구성원이 정확히 1명일 때만 '함께 완료' 추가. 구성원 수·언어가 바뀌면 다시 등록한다.
  const members = useApp((s) => s.members);
  const [lang, setLang] = React.useState(currentLocale());
  useEffect(() => {
    const on = () => setLang(currentLocale());
    i18n.on('languageChanged', on);
    return () => i18n.off('languageChanged', on);
  }, []);
  const together = scheduleActionsTogether({ status, ready, hasSpace, userId, members });
  useEffect(() => {
    if (together !== null) registerScheduleActions(together);
  }, [together, lang]);
  useEffect(() => {
    if (status === 'authed' && hasSpace === true && ready && repoKind === 'supabase' && userId) void usePush.getState().sync(userId);
  }, [status, hasSpace, ready, repoKind, userId]);
}

/** 저장된 언어 선택을 복원·반영하고, 포그라운드 복귀 때 기기 언어 변경도 따라간다. 바뀌면 화면 전체를 새 언어로 다시 그린다. */
function useAppLanguage(): string {
  const [lang, setLang] = React.useState<string>(currentLocale());
  const pref = useLanguageStore((s) => s.pref);
  const hydrated = useLanguageStore((s) => s.hydrated);
  const hydrate = useLanguageStore((s) => s.hydrate);
  useEffect(() => {
    // 실효 언어가 바뀔 때마다(설정 선택·기기 언어 추종 모두) 화면 트리 리마운트 + 푸시 locale 재등록
    const onChanged = () => {
      setLang(currentLocale());
      void refreshPushLocale();
    };
    i18n.on('languageChanged', onChanged);
    return () => i18n.off('languageChanged', onChanged);
  }, []);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  useEffect(() => {
    if (hydrated) applyLanguagePref(pref);
  }, [pref, hydrated]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') syncLanguageWithDevice();
    });
    return () => sub.remove();
  }, []);
  return lang;
}

/** 로그인 상태에서만 푸시 토큰 locale 을 새 언어로 재등록. */
async function refreshPushLocale(): Promise<void> {
  if (useAuth.getState().status !== 'authed') return;
  await usePush.getState().refreshLocale();
}

/** 부팅 뒤 비차단으로 UMP 동의 수집(라우트 가드·BootSplash 는 기다리지 않는다). 웹은 스텁이라 아무 일도 없다. */
function useAdConsentGather() {
  useEffect(() => {
    void useAdConsent.getState().gather();
  }, []);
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
  const langHydrated = useLanguageStore((s) => s.hydrated);
  const bootReady = langHydrated && status !== 'loading' && !(status === 'authed' && hasSpace === null);
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);
  useEffect(() => {
    void usePendingInvite.getState().hydrate();
  }, []);
  useEffect(() => {
    void hydrateTheme();
  }, [hydrateTheme]);
  useRouteGuard();
  useRealtimeSync();
  useAutoRefresh();
  useOrientationPolicy();
  useLayoutDiagnostics();
  usePushSync();
  useAppBadge();
  useEffect(() => {
    logAppDiagnostics();
  }, []);
  useSessionRevalidate();
  useAdConsentGather();
  const lang = useAppLanguage();
  useWidgetSync(lang);
  useQuickActionsSync(lang);
  return (
    <SafeAreaProvider>
      <SimInsetsGate>
      {/* Edge-to-Edge: 배경색은 강제하지 않고 글자색(style)만 테마에 맞춘다 */}
      <StatusBar style={statusBarStyle} />
      {/* 언어가 바뀌면 화면 트리만 다시 그린다. BootSplash 는 key 밖이라 재생되지 않는다. */}
      <Stack key={lang} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <BootSplash ready={bootReady} returning={returning} />
      </SimInsetsGate>
    </SafeAreaProvider>
  );
}

/** 웹 캡처 전용(EXPO_PUBLIC_SIM_INSETS=1 export): URL 값이 있으면 insets 를 덮어쓴다. 네이티브·프로덕션은 항상 null 이라 통과만 한다. */
function SimInsetsGate({ children }: { children: React.ReactNode }) {
  const sim = React.useMemo(() => readSimInsets(), []);
  if (!sim) return <>{children}</>;
  return <SafeAreaInsetsContext.Provider value={sim}>{children}</SafeAreaInsetsContext.Provider>;
}
