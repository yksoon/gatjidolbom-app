import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Repository } from './repository';
import { LocalMockRepository } from './localMock';
import { SupabaseRepository } from './supabaseRepository';
import { getSupabase } from '@/lib/supabase';

let forced: Repository | null = null;
const cache: { supabase?: Repository; local?: Repository } = {};

/** EXPO_PUBLIC_SUPABASE_URL / ANON_KEY 가 모두 있으면 Supabase, 없으면 LocalMock 으로 자동 폴백(테스트·로컬 개발 전용, 사용자 노출 경로 없음). */
export function createRepository(env: Record<string, string | undefined> = process.env): Repository {
  const client = getSupabase({ EXPO_PUBLIC_SUPABASE_URL: env.EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: env.EXPO_PUBLIC_SUPABASE_ANON_KEY });
  if (client) return new SupabaseRepository(client);
  return new LocalMockRepository(AsyncStorage);
}

export function getRepository(): Repository {
  if (forced) return forced;
  const client = getSupabase();
  if (client) return (cache.supabase ??= new SupabaseRepository(client));
  return (cache.local ??= new LocalMockRepository(AsyncStorage));
}

export function setRepositoryForTest(r: Repository | null) {
  forced = r;
  if (!r) {
    cache.supabase = undefined;
    cache.local = undefined;
  }
}
