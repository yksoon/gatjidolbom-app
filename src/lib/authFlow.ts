import { Platform } from 'react-native';

export type FlowType = 'pkce' | 'implicit';

export interface FlowEnv {
  isWeb: boolean;
  /** window.isSecureContext (https 또는 localhost) */
  isSecureContext?: boolean;
  /** crypto.subtle 사용 가능 여부 (PKCE 의 SHA-256 에 필요) */
  hasSubtle?: boolean;
}

/**
 * 네이티브 또는 보안 컨텍스트의 웹 -> pkce.
 * 웹이 HTTP 사설 IP(192.168.x, 100.x Tailscale 등)로 열리면 crypto.subtle 이 없어 pkce 를 못 쓰므로 implicit(#access_token 해시) 로 분기한다.
 */
export function pickFlowType(env: FlowEnv): FlowType {
  if (!env.isWeb) return 'pkce';
  return env.isSecureContext && env.hasSubtle ? 'pkce' : 'implicit';
}

export function detectFlowEnv(): FlowEnv {
  const g = globalThis as { isSecureContext?: boolean; crypto?: { subtle?: unknown } };
  return { isWeb: Platform.OS === 'web', isSecureContext: g.isSecureContext, hasSubtle: !!g.crypto?.subtle };
}

export const NATIVE_REDIRECT = 'gatjidolbom://auth/callback';

/** 웹은 현재 origin 기반(하드코딩 금지), 네이티브는 앱 스킴. */
export function buildRedirectTo(env: { isWeb: boolean; origin?: string | null }): string {
  if (env.isWeb && env.origin) return `${env.origin}/auth/callback`;
  return NATIVE_REDIRECT;
}

export function currentRedirectTo(): string {
  const isWeb = Platform.OS === 'web';
  const origin = isWeb ? (globalThis as { location?: { origin?: string } }).location?.origin : null;
  return buildRedirectTo({ isWeb, origin });
}

/** 쿼리(?a=b)와 해시(#a=b)를 모두 읽는다. 해시가 우선. */
export function parseAuthParams(url: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!url) return out;
  const hashIdx = url.indexOf('#');
  const hash = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';
  const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const qIdx = beforeHash.indexOf('?');
  const query = qIdx >= 0 ? beforeHash.slice(qIdx + 1) : '';
  for (const part of [query, hash]) {
    new URLSearchParams(part).forEach((v, k) => {
      out[k] = v;
    });
  }
  return out;
}
