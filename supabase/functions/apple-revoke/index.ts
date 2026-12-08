// Supabase Edge Function (Deno): 회원 탈퇴 시 Sign in with Apple 연결 해제 (App Store 가이드라인 5.1.1(v))
//
// 흐름: 앱이 탈퇴 직전 Apple 재인증으로 받은 authorizationCode 를 POST {authorization_code} + 로그인한 사용자의 Authorization(JWT)
//   -> 사용자 확인(getUser) + Apple identity 확인 -> client_secret(ES256 JWT) 생성 -> /auth/token 으로 refresh_token 교환
//   -> id_token.sub 가 이 사용자의 Apple sub 와 같은지 확인 -> /auth/revoke -> {revoked:true}. 토큰은 저장·로그하지 않는다.
// 시크릿: APPLE_KEY_ID, APPLE_PRIVATE_KEY(.p8 전체 내용), 선택 APPLE_TEAM_ID(기본 JJ2PDB3Q6S)·APPLE_CLIENT_ID(기본 com.yksoon.gatjidolbom).
// verify_jwt=false (config.toml): 새 Publishable 키 호환을 위해 게이트웨이 검증을 끄고, 함수 안에서 admin.auth.getUser(jwt)로 직접 검증한다.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
import { resolveServiceKey } from '../_shared/keys.ts';
  APPLE_REVOKE_URL,
  APPLE_TOKEN_URL,
  DEFAULT_CLIENT_ID,
  DEFAULT_TEAM_ID,
  MSG_APPLE_FAILED,
  MSG_APPLE_MISMATCH,
  MSG_APPLE_NOT_APPLE_USER,
  MSG_APPLE_NOT_CONFIGURED,
  createAppleClientSecret,
  decodeJwtPayload,
  findAppleSub,
  formBody,
} from './helpers.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
const fail = (status: number, message: string, code = 'apple_revoke_failed') => json({ error: code, message }, status);

async function appleForm(url: string, fields: Record<string, string>, step: string): Promise<Response> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: formBody(fields) });
  if (!res.ok) console.error(`[apple-revoke] step=${step}`, res.status); // 응답 본문(토큰 가능)은 로그에 남기지 않는다
  return res;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const service = resolveServiceKey((k) => Deno.env.get(k));
    const keyId = Deno.env.get('APPLE_KEY_ID');
    const privateKeyPem = Deno.env.get('APPLE_PRIVATE_KEY');
    if (!url || !service) return fail(500, '서버 설정 오류예요.');
    if (!keyId || !privateKeyPem) return fail(503, MSG_APPLE_NOT_CONFIGURED, 'apple_not_configured');
    const teamId = Deno.env.get('APPLE_TEAM_ID') ?? DEFAULT_TEAM_ID;
    const clientId = Deno.env.get('APPLE_CLIENT_ID') ?? DEFAULT_CLIENT_ID;

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) return fail(401, '로그인이 필요해요.', 'unauthorized');
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return fail(401, '로그인이 필요해요.', 'unauthorized');
    const appleSub = findAppleSub(userData.user);
    if (!appleSub) return fail(400, MSG_APPLE_NOT_APPLE_USER, 'not_apple_user');

    const body = await req.json().catch(() => ({}));
    const code = typeof body?.authorization_code === 'string' ? body.authorization_code : '';
    if (!code) return fail(400, '잘못된 요청이에요.', 'bad_request');

    const clientSecret = await createAppleClientSecret({ teamId, keyId, clientId, privateKeyPem });
    const tokenRes = await appleForm(APPLE_TOKEN_URL, { client_id: clientId, client_secret: clientSecret, code, grant_type: 'authorization_code' }, 'token');
    const token = (await tokenRes.json().catch(() => null)) as { refresh_token?: string; id_token?: string } | null;
    if (!tokenRes.ok || !token?.refresh_token) return fail(502, MSG_APPLE_FAILED);

    // 다른 Apple 계정의 code 로 이 사용자를 대신 해지·탈퇴시키지 못하게 sub 를 맞춰 본다.
    const sub = token.id_token ? decodeJwtPayload(token.id_token)?.sub : undefined;
    if (sub !== appleSub) return fail(403, MSG_APPLE_MISMATCH, 'apple_mismatch'); // 토큰은 저장하지 않으므로 그대로 버린다

    const revokeRes = await appleForm(APPLE_REVOKE_URL, { client_id: clientId, client_secret: clientSecret, token: token.refresh_token, token_type_hint: 'refresh_token' }, 'revoke');
    if (!revokeRes.ok) return fail(502, MSG_APPLE_FAILED);
    return json({ revoked: true });
  } catch (e) {
    console.error('[apple-revoke] unexpected', e instanceof Error ? e.name : 'error');
    return fail(500, MSG_APPLE_FAILED);
  }
});
