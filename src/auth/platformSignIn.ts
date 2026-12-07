import type { SupabaseClient } from '@supabase/supabase-js';
import { signInWithAppleNative } from './appleNative';
import { signInWithProvider } from './authService';
import { signInWithKakaoNative } from './kakaoNative';
import type { ProviderId } from './providers';

/**
 * 플랫폼별 로그인 분기. iOS Apple = 네이티브 id_token, iOS/Android 카카오 = 카카오 SDK → signInWithIdToken,
 * 그 외(웹 전체, Android Apple/Google, 네이버 등)는 기존 OAuth/Edge Function. 성공 true, 취소·웹 이동 false.
 */
export async function signInByPlatform(client: SupabaseClient, id: ProviderId, os: string): Promise<boolean> {
  if (id === 'apple' && os === 'ios') return signInWithAppleNative(client);
  if (id === 'kakao' && (os === 'ios' || os === 'android')) return signInWithKakaoNative(client);
  return signInWithProvider(client, id);
}
