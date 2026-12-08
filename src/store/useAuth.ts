import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { setDemoMode } from '@/data';
import { fetchMySpaceId, deleteMyAccount } from '@/auth/authService';
import { needsAppleRevoke, revokeAppleBeforeDelete } from '@/auth/appleRevoke';
import { mapAuthError } from '@/auth/errors';
import { accountEmail, detectAuthProvider, type AuthProviderKind } from '@/auth/account';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { AuthStatus } from '@/lib/routeGuard';
import { kakaoNativeLogout } from '@/auth/kakaoNative';
import { judgeSessionError, setApiErrorHandler, type SessionVerdict } from '@/lib/sessionCheck';
import { clearWidgetState } from '@/native/widgetBridge';
import { usePush } from './usePush';
import { useApp } from './useApp';

export const DEMO_KEY = 'gatjidolbom.mode.v1';
/** 웰컴(첫 소개)을 한 번 봤다는 플래그 */
export const WELCOME_KEY = 'gatjidolbom.welcome.v1';
/** 서버 세션 검증 대기 한도 (넘기면 오프라인으로 보고 로컬 세션으로 진입) */
const VERIFY_TIMEOUT_MS = 8000;
/** 앱 복귀 시 재검증 최소 간격 */
const REVERIFY_MS = 10 * 60 * 1000;

interface AuthState {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  /** 로그인 공급자 (세션 app_metadata 기준) */
  provider: AuthProviderKind;
  /** authed 일 때 소속 공간 유무 (null = 확인 중) */
  hasSpace: boolean | null;
  /** 웰컴(첫 소개) 열람 여부 */
  welcomeSeen: boolean;
  /** 부팅 시 로컬 세션이 있었는가 (스플래시 길이 결정용, null = 확인 중) */
  returning: boolean | null;
  serverConfigured: boolean;
  bootstrap(): Promise<void>;
  /** 현재 세션을 읽어 status/hasSpace 를 갱신하고, 공간이 있으면 데이터를 로드 */
  refreshFromSession(): Promise<void>;
  /** 서버에 세션이 아직 유효한지 확인한다. 계정 삭제·토큰 무효면 로컬 세션을 정리하고 로그인으로 보낸다. */
  validateSession(): Promise<SessionVerdict | 'ok'>;
  /** 오프라인으로 검증을 못 했거나 오래됐으면 다시 검증 */
  revalidateIfNeeded(): Promise<void>;
  markWelcomeSeen(): Promise<void>;
  /** 개발·테스트 전용(사용자 진입 경로 없음). 저장하지 않으므로 다음 실행에는 해제된다. */
  enterDemo(): Promise<void>;
  exitDemo(): Promise<void>;
  /** 온보딩에서 공간 생성/합류가 끝나 앱으로 들어갈 때 */
  onSpaceReady(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

let listening = false;
let purging = false;
let validating = false;
let pendingRevalidate = false;
let lastVerifiedAt = 0;

const withTimeout = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
  new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(fallback); });
  });

export const useAuth = create<AuthState>((set, get) => {
  const app = () => useApp.getState();
  const toSignedOut = () => {
    app().reset();
    void clearWidgetState();
    set({ status: 'signedOut', userId: null, email: null, provider: 'unknown', hasSpace: null });
  };
  /** 서버에서 사라진 계정/무효 토큰: 로컬 세션·카카오 SDK·캐시·메모리 상태를 모두 정리하고 로그아웃 상태로. */
  const purgeLocalSession = async () => {
    if (purging) return;
    purging = true;
    try {
      app().stopRealtime();
      await usePush.getState().unregister();
      const client = getSupabase();
      if (client) await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await kakaoNativeLogout();
      await AsyncStorage.removeItem(DEMO_KEY).catch(() => undefined);
      pendingRevalidate = false;
      toSignedOut();
    } finally {
      purging = false;
    }
  };
  /** 서버 확인. 오류가 없으면 'ok'. 오프라인 등은 로그아웃하지 않고 재검증 대기. */
  const verifyWithServer = async (): Promise<SessionVerdict | 'ok'> => {
    const client = getSupabase();
    if (!client) return 'keep';
    const res = await withTimeout(
      client.auth.getUser().then((r) => r.error ?? null).catch((e: unknown) => (e instanceof Error ? e : new Error(String(e)))),
      VERIFY_TIMEOUT_MS,
      Object.assign(new Error('timeout'), { status: 0 }),
    );
    if (!res) {
      pendingRevalidate = false;
      lastVerifiedAt = Date.now();
      return 'ok';
    }
    const verdict = judgeSessionError(res);
    if (verdict === 'retry') pendingRevalidate = true;
    return verdict;
  };
  const handleApiError = (e: unknown) => {
    if (get().status !== 'authed' || purging) return;
    const err = (e ?? {}) as { message?: string; status?: number; code?: string; name?: string };
    const v = judgeSessionError(err);
    if (v === 'signOut') void purgeLocalSession();
    else if (v === 'retry') pendingRevalidate = true;
  };
  return {
    status: 'loading',
    userId: null,
    email: null,
    provider: 'unknown' as AuthProviderKind,
    hasSpace: null,
    welcomeSeen: true, // 플래그를 읽기 전에는 화면을 바꾸지 않는다
    returning: null,
    serverConfigured: isSupabaseConfigured(),
    bootstrap: async () => {
      // 예전 데모 상태로 저장된 사용자는 데모를 해제하고 웰컴/로그인으로 보낸다.
      await AsyncStorage.removeItem(DEMO_KEY).catch(() => undefined);
      setDemoMode(false);
      const seen = (await AsyncStorage.getItem(WELCOME_KEY).catch(() => null)) === '1';
      set({ welcomeSeen: seen });
      setApiErrorHandler(handleApiError);
      const client = getSupabase();
      if (client && !listening) {
        listening = true;
        client.auth.onAuthStateChange((event, session) => {
          // 콜백 안에서 supabase 를 await 하면 교착될 수 있어 한 틱 미룬다.
          // 토큰 갱신 실패·다른 기기에서의 계정 삭제 등으로 세션이 사라지면 같은 정리를 한다.
          if (get().status === 'authed' && (event === 'SIGNED_OUT' || (!session && event !== 'INITIAL_SESSION'))) setTimeout(() => void purgeLocalSession(), 0);
          if (event === 'SIGNED_IN' && get().status !== 'demo' && get().status !== 'authed') setTimeout(() => void get().refreshFromSession(), 0);
        });
      }
      if (!client) {
        set({ returning: false });
        return toSignedOut();
      }
      const { data } = await client.auth.getSession();
      if (!data.session) {
        set({ returning: false });
        return toSignedOut();
      }
      set({ returning: true });
      // 삭제된 계정의 잔여 세션 방지: 로컬 세션이 있어도 서버에서 확인한다.
      const verdict = await verifyWithServer();
      if (verdict === 'signOut') return purgeLocalSession();
      await get().refreshFromSession();
    },
    validateSession: async () => {
      if (get().status !== 'authed' || validating) return 'keep';
      validating = true;
      try {
        const v = await verifyWithServer();
        if (v === 'signOut') await purgeLocalSession();
        return v;
      } finally {
        validating = false;
      }
    },
    revalidateIfNeeded: async () => {
      if (get().status !== 'authed') return;
      if (pendingRevalidate || Date.now() - lastVerifiedAt > REVERIFY_MS) await get().validateSession();
    },
    markWelcomeSeen: async () => {
      set({ welcomeSeen: true });
      await AsyncStorage.setItem(WELCOME_KEY, '1').catch(() => undefined);
    },
    refreshFromSession: async () => {
      const client = getSupabase();
      if (!client || get().status === 'demo') {
        if (get().status !== 'demo') set({ status: 'signedOut' });
        return;
      }
      const { data } = await client.auth.getSession();
      const user = data.session?.user;
      if (!user) return toSignedOut();
      lastVerifiedAt = lastVerifiedAt || Date.now();
      set({ status: 'authed', userId: user.id, email: accountEmail(user), provider: detectAuthProvider(user), hasSpace: null });
      try {
        const sid = await fetchMySpaceId(client, user.id);
        set({ hasSpace: !!sid });
        if (sid) await app().init();
      } catch (e) {
        handleApiError(e);
        useApp.setState({ error: e instanceof Error ? e.message : mapAuthError(String(e)) });
        set({ hasSpace: false });
      }
    },
    enterDemo: async () => {
      setDemoMode(true);
      app().reset();
      set({ status: 'demo', userId: null, email: null, provider: 'unknown', hasSpace: null });
      await app().init();
    },
    exitDemo: async () => {
      await AsyncStorage.removeItem(DEMO_KEY);
      setDemoMode(false);
      app().reset();
      set({ status: 'signedOut', userId: null, email: null, provider: 'unknown', hasSpace: null });
      await get().refreshFromSession();
    },
    onSpaceReady: async () => {
      const client = getSupabase();
      if (!client) return;
      set({ hasSpace: true });
      await app().init();
    },
    signOut: async () => {
      app().stopRealtime();
      await usePush.getState().unregister(); // 세션이 살아 있을 때 이 기기 푸시 토큰 삭제
      const client = getSupabase();
      if (client) await client.auth.signOut().catch(() => undefined);
      await kakaoNativeLogout(); // 카카오 SDK 세션 정리(실패·웹 무시)
      toSignedOut();
    },
    deleteAccount: async () => {
      const client = getSupabase();
      if (!client) throw new Error('아직 서버가 연결되지 않았어요.');
      // Apple 로그인 사용자는 먼저 Apple 연결을 해제한다(실패·취소면 여기서 중단, 계정은 그대로).
      if (needsAppleRevoke(get().provider, Platform.OS)) await revokeAppleBeforeDelete(client);
      app().stopRealtime();
      await usePush.getState().unregister(); // 계정 삭제 시 토큰·설정·로그는 auth.users cascade 로도 정리된다
      await deleteMyAccount(client);
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await kakaoNativeLogout();
      toSignedOut();
    },
  };
});
