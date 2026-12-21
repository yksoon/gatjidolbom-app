import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { currentRedirectTo, parseAuthParams } from '@/lib/authFlow';
import { mapAuthError, type AuthErrorLike } from './errors';
import { buildNaverAuthorizeUrl, makeNonce } from './naver';
import { buildKakaoAuthorizeUrl, isKakaoStateValid } from './kakaoWeb';
import { readAuthEnv, type ProviderId } from './providers';
import { getFlowType, readSupabaseEnv } from '@/lib/supabase';
import { reportApiError, toApiError } from '@/lib/sessionCheck';
import { normalizeInviteCode } from '@/lib/inviteCode';
import type { CareSpace } from '@/domain/types';
import { isValidTimeZone } from '@/domain/kst';
import { t } from '@/i18n';

const NAVER_STATE_KEY = 'gatjidolbom.naver.state.v1';
const KAKAO_FLOW_KEY = 'gatjidolbom.kakao.web.v1';

function fail(error: AuthErrorLike | null | undefined) {
  if (error) {
    const err = toApiError(error, mapAuthError(error));
    reportApiError(err); // 계정 삭제·세션 무효면 로그인 화면으로
    throw err;
  }
}

/** 돌아온 URL(쿼리/해시)에서 세션을 만든다. 해시 토큰(implicit·네이버) 또는 PKCE code 를 처리. */
export async function consumeAuthUrl(client: SupabaseClient, url: string | null | undefined): Promise<boolean> {
  const p = parseAuthParams(url);
  if (p.error || p.error_description) throw new Error(mapAuthError(p.error_description ?? p.error));
  if (p.access_token && p.refresh_token) {
    // 네이버 플로우는 state(nonce)를 echo 한다. 저장한 값과 다르면 거부(CSRF 방지).
    const saved = await AsyncStorage.getItem(NAVER_STATE_KEY);
    const kakaoFlow = (await AsyncStorage.getItem(KAKAO_FLOW_KEY)) === '1';
    if (kakaoFlow) {
      await AsyncStorage.removeItem(KAKAO_FLOW_KEY);
      if (!isKakaoStateValid(saved, p.state)) {
        await AsyncStorage.removeItem(NAVER_STATE_KEY);
        throw new Error(t('auth.badRequest'));
      }
    } else if (p.state && saved && p.state !== saved) throw new Error(t('auth.badRequest'));
    if (p.state) await AsyncStorage.removeItem(NAVER_STATE_KEY);
    const { error } = await client.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
    fail(error);
    return true;
  }
  if (p.code && getFlowType() === 'pkce') {
    const { error } = await client.auth.exchangeCodeForSession(p.code);
    fail(error);
    return true;
  }
  const { data } = await client.auth.getSession(); // implicit: SDK 가 이미 해시를 파싱했을 수 있다
  return !!data.session;
}

async function openAuthPopup(client: SupabaseClient, url: string, redirectTo: string) {
  const res = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (res.type === 'success') return consumeAuthUrl(client, res.url);
  return false; // 사용자가 닫음
}

/** Apple/Google은 Supabase OAuth, 네이버·웹 카카오는 Edge Function(naver-auth/kakao-auth GET) 경유(네이티브 카카오는 platformSignIn 에서 SDK). 웹은 페이지 이동(true 반환 없음), 네이티브는 완료 시 true. */
export async function signInWithProvider(client: SupabaseClient, provider: ProviderId): Promise<boolean> {
  const redirectTo = currentRedirectTo();
  const isWeb = Platform.OS === 'web';
  if (provider === 'naver') {
    const clientId = readAuthEnv().EXPO_PUBLIC_NAVER_CLIENT_ID;
    const supabaseUrl = readSupabaseEnv().EXPO_PUBLIC_SUPABASE_URL;
    if (!clientId || !supabaseUrl) throw new Error(t('auth.keyMissing', { name: t('auth.provider_naver') }));
    const nonce = makeNonce();
    await AsyncStorage.setItem(NAVER_STATE_KEY, nonce);
    const url = buildNaverAuthorizeUrl({ clientId, supabaseUrl, redirectTo, nonce });
    if (isWeb) {
      (globalThis as { location: Location }).location.assign(url);
      return false;
    }
    return openAuthPopup(client, url, redirectTo);
  }
  if (provider === 'kakao' && isWeb) {
    // 웹 카카오는 Supabase 기본 provider(닉네임·사진 scope 포함) 대신 account_email 만 요청하는 직접 authorize + kakao-auth Edge.
    const restKey = readAuthEnv().EXPO_PUBLIC_KAKAO_REST_KEY;
    const supabaseUrl = readSupabaseEnv().EXPO_PUBLIC_SUPABASE_URL;
    if (!restKey || !supabaseUrl) throw new Error(t('auth.keyMissing', { name: t('auth.provider_kakao') }));
    const nonce = makeNonce();
    await AsyncStorage.setItem(NAVER_STATE_KEY, nonce);
    await AsyncStorage.setItem(KAKAO_FLOW_KEY, '1');
    (globalThis as { location: Location }).location.assign(buildKakaoAuthorizeUrl({ restKey, supabaseUrl, redirectTo, nonce }));
    return false;
  }
  const { data, error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: !isWeb } });
  fail(error);
  if (isWeb || !data.url) return false;
  return openAuthPopup(client, data.url, redirectTo);
}

export type EmailResult = 'signedIn' | 'needsConfirm';

export async function signInWithEmail(client: SupabaseClient, email: string, password: string): Promise<EmailResult> {
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  fail(error);
  return 'signedIn';
}

export async function signUpWithEmail(client: SupabaseClient, email: string, password: string): Promise<EmailResult> {
  const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: currentRedirectTo() } });
  fail(error);
  return data.session ? 'signedIn' : 'needsConfirm';
}

export async function fetchMySpaceId(client: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await client.from('space_members').select('space_id').eq('user_id', userId).limit(1);
  if (error) throw toApiError(error, mapAuthError(error));
  return data?.length ? (data[0].space_id as string) : null;
}

export async function createSpace(client: SupabaseClient, name: string, displayName: string, timeZone?: string): Promise<CareSpace> {
  // 새 공간의 시간대는 만든 사람 기기의 시간대(잘못되면 서버가 거부하므로 검증된 값만 보낸다).
  const tz = isValidTimeZone(timeZone) ? timeZone : undefined;
  const { data, error } = await client.rpc('create_care_space_with_owner', { p_name: name.trim(), p_display_name: displayName.trim(), ...(tz ? { p_time_zone: tz } : {}) });
  fail(error);
  return data as CareSpace;
}

export async function joinSpace(client: SupabaseClient, code: string, displayName: string): Promise<CareSpace> {
  const { data, error } = await client.rpc('join_care_space_by_code', { p_code: normalizeInviteCode(code), p_display_name: displayName.trim() });
  fail(error);
  return data as CareSpace;
}

export async function deleteMyAccount(client: SupabaseClient): Promise<void> {
  const { error } = await client.rpc('delete_my_account');
  fail(error);
}
