import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { setDemoMode } from '@/data';
import { fetchMySpaceId, deleteMyAccount } from '@/auth/authService';
import { mapAuthError } from '@/auth/errors';
import { accountEmail, detectAuthProvider, type AuthProviderKind } from '@/auth/account';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import type { AuthStatus } from '@/lib/routeGuard';
import { kakaoNativeLogout } from '@/auth/kakaoNative';
import { useApp } from './useApp';

export const DEMO_KEY = 'gatjidolbom.mode.v1';

interface AuthState {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  /** 로그인 공급자 (세션 app_metadata 기준) */
  provider: AuthProviderKind;
  /** authed 일 때 소속 공간 유무 (null = 확인 중) */
  hasSpace: boolean | null;
  serverConfigured: boolean;
  bootstrap(): Promise<void>;
  /** 현재 세션을 읽어 status/hasSpace 를 갱신하고, 공간이 있으면 데이터를 로드 */
  refreshFromSession(): Promise<void>;
  enterDemo(): Promise<void>;
  exitDemo(): Promise<void>;
  /** 온보딩에서 공간 생성/합류가 끝나 앱으로 들어갈 때 */
  onSpaceReady(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
}

let listening = false;

export const useAuth = create<AuthState>((set, get) => {
  const app = () => useApp.getState();
  const toSignedOut = () => {
    app().reset();
    set({ status: 'signedOut', userId: null, email: null, provider: 'unknown', hasSpace: null });
  };
  return {
    status: 'loading',
    userId: null,
    email: null,
    provider: 'unknown' as AuthProviderKind,
    hasSpace: null,
    serverConfigured: isSupabaseConfigured(),
    bootstrap: async () => {
      const demo = (await AsyncStorage.getItem(DEMO_KEY)) === 'demo';
      if (demo) {
        setDemoMode(true);
        set({ status: 'demo' });
        await app().init();
        return;
      }
      setDemoMode(false);
      const client = getSupabase();
      if (client && !listening) {
        listening = true;
        client.auth.onAuthStateChange((event) => {
          // 콜백 안에서 supabase 를 await 하면 교착될 수 있어 한 틱 미룬다.
          if (event === 'SIGNED_OUT' && get().status === 'authed') setTimeout(() => toSignedOut(), 0);
          if (event === 'SIGNED_IN' && get().status !== 'demo' && get().status !== 'authed') setTimeout(() => void get().refreshFromSession(), 0);
        });
      }
      await get().refreshFromSession();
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
      set({ status: 'authed', userId: user.id, email: accountEmail(user), provider: detectAuthProvider(user), hasSpace: null });
      try {
        const sid = await fetchMySpaceId(client, user.id);
        set({ hasSpace: !!sid });
        if (sid) await app().init();
      } catch (e) {
        useApp.setState({ error: e instanceof Error ? e.message : mapAuthError(String(e)) });
        set({ hasSpace: false });
      }
    },
    enterDemo: async () => {
      await AsyncStorage.setItem(DEMO_KEY, 'demo');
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
      const client = getSupabase();
      if (client) await client.auth.signOut().catch(() => undefined);
      await kakaoNativeLogout(); // 카카오 SDK 세션 정리(실패·웹 무시)
      toSignedOut();
    },
    deleteAccount: async () => {
      const client = getSupabase();
      if (!client) throw new Error('아직 서버가 연결되지 않았어요.');
      app().stopRealtime();
      await deleteMyAccount(client);
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await kakaoNativeLogout();
      toSignedOut();
    },
  };
});
