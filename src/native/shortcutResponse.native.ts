import { router } from 'expo-router';
import { getSupabase } from '@/lib/supabase';
import { handleShortcut, type AuthWait, type ShortcutOutcome } from '@/lib/quickActionHandler';
import { quickActionsBridge } from '@/native/quickActions';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { noticeFromOutcome, useShortcutNotice } from '@/store/useShortcutNotice';

const AUTH_WAIT_MS = 20_000;

/** 인증 확인 + 공간 로드(ready)까지 대기. 로그아웃·공간 없음이면 'signedOut', 시간 초과면 'timeout'. */
function waitForAuth(): Promise<AuthWait> {
  const check = (): AuthWait | null => {
    const a = useAuth.getState();
    if (a.status === 'signedOut') return 'signedOut';
    if (a.status === 'authed') {
      if (a.hasSpace === false) return 'signedOut';
      if (a.hasSpace === true && useApp.getState().ready) return 'authed';
    }
    return null;
  };
  const first = check();
  if (first) return Promise.resolve(first);
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: AuthWait) => { if (done) return; done = true; clearTimeout(timer); u1(); u2(); resolve(v); };
    const onChange = () => { const v = check(); if (v) finish(v); };
    const u1 = useAuth.subscribe(onChange);
    const u2 = useApp.subscribe(onChange);
    const timer = setTimeout(() => finish('timeout'), AUTH_WAIT_MS);
  });
}

/** 결과는 스토어에 보관하고 오늘 탭(ShortcutNotice)이 보여준다. 탭이 아직 없어도 유실되지 않는다. */
async function onResult(o: ShortcutOutcome): Promise<void> {
  const notices = useShortcutNotice.getState();
  if (o.status === 'signedOut') { notices.clear(); return; }
  if (o.status === 'ignored') return;
  if (o.status === 'ok') {
    const app = useApp.getState();
    if (app.ready) void app.resync();
  }
  const n = noticeFromOutcome(o, { userId: useAuth.getState().userId, spaceId: useApp.getState().space?.id ?? null });
  if (n) notices.show(n);
}

// 로그아웃·다른 계정·공간 전환 시 남은 안내를 지운다(오늘 탭이 없어도 동작)
const dropStale = () => {
  const a = useAuth.getState();
  useShortcutNotice.getState().clearIfStale({ userId: a.userId, spaceId: useApp.getState().space?.id ?? null, signedOut: a.status === 'signedOut' });
};
useAuth.subscribe(dropStale);
useApp.subscribe(dropStale);

function process(params: Record<string, string> | null): void {
  if (!params) return;
  void handleShortcut(params, {
    client: () => getSupabase(),
    now: () => new Date(),
    waitForAuth,
    current: () => {
      const a = useAuth.getState();
      const s = useApp.getState();
      return { userId: a.userId, spaceId: s.space?.id ?? null, hasItem: (id) => !!s.schedule?.some((i) => i.id === id) };
    },
    openToday: () => { try { router.navigate('/(tabs)'); } catch { /* 무시 */ } },
    onResult,
  });
}

// 모듈 최상위에서 1회: 앱 종료 상태에서 눌렀다면 시작 때 한 번 가져가고(네이티브가 비움 → OTA reload 뒤 되살아나지 않음), 실행 중에는 신호가 올 때마다 가져간다.
if (quickActionsBridge.available) {
  const pull = () => { void quickActionsBridge.consumePending().then(process).catch(() => undefined); };
  quickActionsBridge.subscribe(pull);
  pull();
}
