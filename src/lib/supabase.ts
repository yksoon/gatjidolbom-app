import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { detectFlowEnv, pickFlowType, type FlowType } from './authFlow';

export interface SupabaseEnv {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
}

let cached: { key: string; client: SupabaseClient; flow: FlowType } | null = null;

/** Expo 는 process.env.EXPO_PUBLIC_* 를 정적 치환하므로 직접 참조한다. */
export function readSupabaseEnv(): SupabaseEnv {
  return {
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function isSupabaseConfigured(env: SupabaseEnv = readSupabaseEnv()): boolean {
  return !!(env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
}

/** 앱 전체가 공유하는 단일 클라이언트. 환경변수가 없으면 null (데모 모드). service_role 키는 쓰지 않는다. */
export function getSupabase(env: SupabaseEnv = readSupabaseEnv()): SupabaseClient | null {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const id = `${url}|${key}`;
  if (cached?.key === id) return cached.client;
  const flow = pickFlowType(detectFlowEnv());
  const client = createClient(url, key, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      flowType: flow,
      // implicit(웹 HTTP 사설 IP): 돌아온 URL 의 #access_token 해시를 SDK 가 직접 파싱한다.
      // pkce: /auth/callback 화면이 code 를 직접 교환하므로 자동 감지는 끈다 (이중 교환 방지).
      detectSessionInUrl: flow === 'implicit' && detectFlowEnv().isWeb,
    },
  });
  cached = { key: id, client, flow };
  return client;
}

export function getFlowType(): FlowType {
  return cached?.flow ?? pickFlowType(detectFlowEnv());
}
