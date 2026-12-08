// apple-revoke 의 순수 함수 (Deno 전용 API 미사용 -> Jest 로도 테스트한다). WebCrypto(globalThis.crypto.subtle)만 쓴다.
//
// 방식: 탈퇴 직전 앱이 Apple 재인증으로 받은 일회용 authorizationCode 를 보낸다.
// 함수는 code -> refresh_token 교환 -> 즉시 revoke 한다. refresh_token 은 어디에도 저장하지 않는다(새 저장 데이터 없음).

export const APPLE_ISS = 'https://appleid.apple.com';
export const APPLE_TOKEN_URL = `${APPLE_ISS}/auth/token`;
export const APPLE_REVOKE_URL = `${APPLE_ISS}/auth/revoke`;
export const DEFAULT_TEAM_ID = 'JJ2PDB3Q6S';
export const DEFAULT_CLIENT_ID = 'com.yksoon.gatjidolbom';

export const MSG_APPLE_NOT_CONFIGURED = 'Apple 연결 해제 설정이 아직 완료되지 않았어요.';
export const MSG_APPLE_NOT_APPLE_USER = 'Apple로 로그인한 계정이 아니에요.';
export const MSG_APPLE_MISMATCH = '현재 로그인한 Apple 계정과 달라요. 같은 Apple 계정으로 다시 확인해 주세요.';
export const MSG_APPLE_FAILED = 'Apple 연결을 해제하지 못했어요. 잠시 후 다시 시도해 주세요.';

export function base64url(input: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input instanceof Uint8Array ? input : new Uint8Array(input);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** .p8(PEM, PKCS#8) 문자열 -> DER 바이트. 시크릿에 줄바꿈이 `\n` 리터럴로 들어와도 처리한다. */
export function pemToDer(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN [^-]+-----/, '')
    .replace(/-----END [^-]+-----/, '')
    .replace(/\s+/g, '');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface ClientSecretInput {
  teamId: string;
  keyId: string;
  clientId: string;
  privateKeyPem: string;
  /** 초 단위 현재 시각(테스트용 주입). */
  nowSec?: number;
  /** 유효 기간(초). Apple 상한은 6개월, 여기서는 짧게 5분. */
  ttlSec?: number;
}

/** Apple client_secret(ES256 JWT) 생성. */
export async function createAppleClientSecret(i: ClientSecretInput): Promise<string> {
  const now = i.nowSec ?? Math.floor(Date.now() / 1000);
  const header = { alg: 'ES256', kid: i.keyId, typ: 'JWT' };
  const claims = { iss: i.teamId, iat: now, exp: now + (i.ttlSec ?? 300), aud: APPLE_ISS, sub: i.clientId };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(i.privateKeyPem), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64url(sig)}`;
}

/** JWT payload 를 서명 검증 없이 읽는다(Apple 토큰 엔드포인트가 TLS 로 직접 준 id_token 용). */
export function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const part = jwt.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const json = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

interface IdentityLike {
  provider?: string;
  id?: string;
  identity_data?: { sub?: string } | null;
}

/** Supabase 사용자의 Apple identity 의 sub(Apple 사용자 ID). Apple 로그인 사용자가 아니면 null. */
export function findAppleSub(user: { identities?: IdentityLike[] | null } | null | undefined): string | null {
  const id = user?.identities?.find((x) => x.provider === 'apple');
  if (!id) return null;
  return id.identity_data?.sub ?? id.id ?? null;
}

/** x-www-form-urlencoded 본문. */
export function formBody(fields: Record<string, string>): string {
  return new URLSearchParams(fields).toString();
}
