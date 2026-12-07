import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Repository } from './repository';
import { LocalMockRepository } from './localMock';
import { SupabaseRepository } from './supabaseRepository';

let repo: Repository | null = null;

/** EXPO_PUBLIC_SUPABASE_URL / ANON_KEY 가 모두 있으면 Supabase, 없으면 LocalMock 으로 자동 폴백. */
export function createRepository(env: Record<string, string | undefined> = process.env): Repository {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) return new SupabaseRepository(url, key);
  return new LocalMockRepository(AsyncStorage);
}

export function getRepository(): Repository {
  if (!repo) {
    // Expo 는 process.env.EXPO_PUBLIC_* 를 정적 치환하므로 직접 참조한다.
    repo = createRepository({
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    });
  }
  return repo;
}

export function setRepositoryForTest(r: Repository | null) {
  repo = r;
}
