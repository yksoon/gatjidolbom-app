import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { mapAuthError } from './errors';
import { t } from '@/i18n';

/** 사용자가 Apple 시트를 닫은 경우. */
export function isAppleCancel(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'ERR_REQUEST_CANCELED';
}

/** rawNonce 의 SHA-256 hex. Apple 에는 해시를, Supabase 에는 원문을 넘긴다. */
export async function hashNonce(raw: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
}

export function makeRawNonce(): string {
  return Array.from(Crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function composeFullName(n?: { familyName?: string | null; givenName?: string | null } | null): string | null {
  const s = `${n?.familyName ?? ''}${n?.givenName ?? ''}`.trim();
  return s || null;
}

/** iOS 네이티브 Apple 로그인. 성공 true, 취소 false(조용히 종료), 사용 불가/실패는 throw. */
export async function signInWithAppleNative(client: SupabaseClient): Promise<boolean> {
  if (!(await AppleAuthentication.isAvailableAsync())) throw new Error(t('auth.appleUnavailable'));
  const rawNonce = makeRawNonce();
  try {
    const cred = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: await hashNonce(rawNonce),
    });
    if (!cred.identityToken) throw new Error(t('auth.appleNoInfo'));
    const { error } = await client.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken, nonce: rawNonce });
    if (error) throw new Error(mapAuthError(error));
    const name = composeFullName(cred.fullName); // 최초 로그인에만 내려온다
    if (name) await client.auth.updateUser({ data: { full_name: name } });
    return true;
  } catch (e) {
    if (isAppleCancel(e)) return false;
    throw e;
  }
}
