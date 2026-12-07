import type { SupabaseClient } from '@supabase/supabase-js';
import { hashNonce, makeRawNonce } from './appleNative';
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

/**
 * 네이티브(iOS/Android) 카카오 로그인. 카카오톡 앱 로그인을 우선하고 미설치/실패 시 카카오계정 로그인으로 넘어간다(SDK 동작).
 * nonce: 카카오에는 SHA-256 hex, Supabase 에는 원문 (Supabase 가 해시와 id_token.nonce 를 비교한다).
 * 성공 true, 취소 false(조용히 종료), 그 외 한국어 메시지로 throw.
 */
export async function signInWithKakaoNative(client: SupabaseClient): Promise<boolean> {
  const rawNonce = makeRawNonce();
  let idToken: string | undefined;
  try {
    const kakao = loadKakao();
    const token = await kakao.login({ nonce: await hashNonce(rawNonce) });
    idToken = token.idToken;
  } catch (e) {
    if (isKakaoCancel(e)) return false;
    throw new Error(mapKakaoError(e));
  }
  if (!idToken) throw new Error('카카오 로그인 정보를 받지 못했어요. 다시 시도해 주세요.');
  const { error } = await client.auth.signInWithIdToken({ provider: 'kakao', token: idToken, nonce: rawNonce });
  if (error) throw new Error(mapAuthError(error));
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
