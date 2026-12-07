import type { SupabaseClient } from '@supabase/supabase-js';
import { mapAuthError } from './errors';

type KakaoModule = typeof import('@react-native-seoul/kakao-login');

/** 사용자가 카카오톡/카카오계정 로그인 화면에서 취소한 경우(iOS "ClientFailed(Cancelled)", Android "User canceled login." 등). */
export function isKakaoCancel(e: unknown): boolean {
  if (typeof e !== 'object' || e === null) return false;
  const { code, message } = e as { code?: unknown; message?: unknown };
  const text = `${typeof code === 'string' ? code : ''} ${typeof message === 'string' ? message : ''}`;
  return /cancel/i.test(text);
}

/** 카카오 SDK 오류를 한국어 안내로. 토큰 등은 메시지에 담지 않는다. */
export function mapKakaoError(e: unknown): string {
  const message = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  const l = message.toLowerCase();
  if (l.includes('mustinitappkey') || l.includes('never initialized') || l.includes('invalid app key')) return '카카오 로그인 설정이 아직 완료되지 않았어요.';
  if (l.includes('network') || l.includes('timed out') || l.includes('offline') || l.includes('unreachable')) return '네트워크 연결을 확인해 주세요.';
  if (l.includes('current activity is null')) return '화면이 준비되지 않았어요. 잠시 후 다시 시도해 주세요.';
  if (l.includes('misconfigured') || l.includes('invalid_client') || l.includes('key hash') || l.includes('invalid android_key_hash') || l.includes('ios bundle')) return '카카오 앱 설정(키 해시·번들 ID)이 맞지 않아요. 관리자에게 알려 주세요.';
  if (l.includes('access_denied') || l.includes('consent')) return '카카오 계정 정보 제공에 동의해 주셔야 로그인할 수 있어요.';
  return '카카오 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.';
}

/** SDK 를 지연 로드(웹 번들·테스트에서 네이티브 모듈을 건드리지 않는다). */
function loadKakao(): KakaoModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@react-native-seoul/kakao-login') as KakaoModule;
}

/** Edge Function 오류 응답({message})이 있으면 그 한국어 메시지를 쓴다. */
async function functionErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  try {
    const body = (await ctx?.json?.()) as { message?: unknown } | undefined;
    if (typeof body?.message === 'string' && body.message) return body.message;
  } catch {
    /* 본문 없음 */
  }
  return mapAuthError(error instanceof Error ? error.message : String(error));
}

/**
 * 네이티브(iOS/Android) 카카오 로그인. 카카오톡 앱 로그인을 우선하고 미설치/실패 시 카카오계정 로그인으로 넘어간다(SDK 동작).
 * 카카오 id_token 에는 email_verified 가 없어 signInWithIdToken 이 422 라서, accessToken 을 Edge Function(kakao-auth)에 보내 세션을 받는다.
 * 성공 true, 취소 false(조용히 종료), 그 외 한국어 메시지로 throw.
 */
export async function signInWithKakaoNative(client: SupabaseClient): Promise<boolean> {
  let accessToken: string | undefined;
  try {
    const kakao = loadKakao();
    const token = await kakao.login();
    accessToken = token.accessToken;
  } catch (e) {
    if (isKakaoCancel(e)) return false;
    throw new Error(mapKakaoError(e));
  }
  if (!accessToken) throw new Error('카카오 로그인 정보를 받지 못했어요. 다시 시도해 주세요.');
  const { data, error } = await client.functions.invoke('kakao-auth', { body: { access_token: accessToken } });
  if (error) throw new Error(await functionErrorMessage(error));
  const session = data as { access_token?: string; refresh_token?: string } | null;
  if (!session?.access_token || !session.refresh_token) throw new Error('카카오 로그인 정보를 받지 못했어요. 다시 시도해 주세요.');
  const { error: setErr } = await client.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
  if (setErr) throw new Error(mapAuthError(setErr));
  return true;
}

/** 앱 로그아웃 시 카카오 SDK 세션도 정리. 실패·웹은 무시. */
export async function kakaoNativeLogout(): Promise<void> {
  try {
    const kakao = loadKakao();
    await kakao.logout();
  } catch {
    /* 무시 */
  }
}
