import * as AppleAuthentication from 'expo-apple-authentication';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isAppleCancel } from './appleNative';
import { mapAuthError } from './errors';

export const MSG_APPLE_REVOKE_CANCELED = 'Apple 확인을 취소해서 탈퇴를 진행하지 않았어요. 탈퇴하려면 Apple 확인이 필요해요.';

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

/** iOS 네이티브 Apple 로그인 사용자만 대상(웹·Android Apple 은 기본 비활성). */
export function needsAppleRevoke(provider: string, os: string): boolean {
  return provider === 'apple' && os === 'ios';
}

/**
 * 탈퇴 직전 Apple 연결 해제(심사 5.1.1(v)). Apple 재인증으로 일회용 authorizationCode 를 받아 apple-revoke Edge Function 에 보낸다.
 * refresh_token 은 서버가 교환·즉시 해지하며 저장하지 않는다. 취소·실패는 throw 해서 탈퇴를 진행하지 않는다.
 */
export async function revokeAppleBeforeDelete(client: SupabaseClient): Promise<void> {
  let code: string | null = null;
  try {
    const cred = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    code = cred.authorizationCode;
  } catch (e) {
    if (isAppleCancel(e)) throw new Error(MSG_APPLE_REVOKE_CANCELED);
    throw new Error('Apple 확인에 실패했어요. 잠시 후 다시 시도해 주세요.');
  }
  if (!code) throw new Error('Apple 확인 정보를 받지 못했어요. 다시 시도해 주세요.');
  const { error } = await client.functions.invoke('apple-revoke', { body: { authorization_code: code } });
  if (error) throw new Error(await functionErrorMessage(error));
}
