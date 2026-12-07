// Supabase Edge Function (Deno): 네이버 로그인 -> Supabase 세션 발급
//
// 흐름
//  1) 앱이 https://nid.naver.com/oauth2.0/authorize?...&redirect_uri=<이 함수 URL>&state=<base64url({r,n})> 로 보낸다.
//  2) 네이버가 이 함수(GET ?code&state)로 돌아온다.
//  3) code -> access_token 교환 -> 프로필 조회 -> service role 로 사용자 생성/조회
//     -> magic link(hashed_token) 생성 -> verifyOtp 로 세션 발급
//  4) 앱의 /auth/callback#access_token=...&refresh_token=...&state=<n> 로 302 redirect
// POST {code, state} 로 호출하면 같은 처리를 하고 JSON 세션을 돌려준다.
//
// 필요한 시크릿(supabase secrets set): NAVER_CLIENT_ID, NAVER_CLIENT_SECRET, (선택) APP_REDIRECT_ORIGINS
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY 는 함수 런타임이 자동 주입한다. 코드에 하드코딩하지 않는다.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildRedirect, decodeState, isAllowedRedirect, isEmailExistsError, MSG_NOT_CONFIGURED, syntheticEmail } from './helpers.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function issueSession(code: string, state: string, naverId: string, secret: string, selfUrl: string) {
  const tokenRes = await fetch(
    `https://nid.naver.com/oauth2.0/token?${new URLSearchParams({ grant_type: 'authorization_code', client_id: naverId, client_secret: secret, code, state, redirect_uri: selfUrl })}`,
  );
  const token = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !token.access_token) throw new HttpError(401, '네이버 인증에 실패했어요. 다시 시도해 주세요.');

  const profileRes = await fetch('https://openapi.naver.com/v1/nid/me', { headers: { Authorization: `Bearer ${token.access_token}` } });
  const profile = (await profileRes.json().catch(() => ({}))).response;
  if (!profileRes.ok || !profile?.id) throw new HttpError(401, '네이버 프로필을 가져오지 못했어요.');

  const url = Deno.env.get('SUPABASE_URL');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !service || !anon) throw new HttpError(500, '서버 설정 오류예요.');

  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
  const email = syntheticEmail(String(profile.id));
  const app_metadata = {
    // 가입 계정 유형(user_profiles.auth_provider)은 app_metadata.provider 로 판별한다.
    provider: 'naver', providers: ['naver'],
  };
  const user_metadata = { provider: 'naver', naver_id: String(profile.id), full_name: profile.name ?? profile.nickname ?? null, naver_email: profile.email ?? null };

  // 1) 사용자를 "이메일 확인 완료" 상태로 보장한다. (미확인 사용자에게는 magiclink 토큰이 가입 확인용이라 verifyOtp 가 실패한다)
  let userId: string | undefined;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata, user_metadata });
  if (!created.error && created.data.user) {
    userId = created.data.user.id;
  } else if (isEmailExistsError(created.error)) {
    // 이미 있는 사용자(미확인 상태 포함): generateLink 응답으로 id 를 찾아 확인 처리한다.
    const existing = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    userId = existing.data?.user?.id;
    if (userId) {
      const upd = await admin.auth.admin.updateUserById(userId, { email_confirm: true, app_metadata, user_metadata });
      if (upd.error) {
        console.error('[naver-auth] step=updateUser', upd.error.code ?? upd.error.status);
        throw new HttpError(500, '세션을 만들지 못했어요.');
      }
    } else {
      console.error('[naver-auth] step=findUser', existing.error?.code ?? existing.error?.status);
    }
  } else {
    console.error('[naver-auth] step=createUser', created.error?.code ?? created.error?.status);
  }
  if (!userId) throw new HttpError(500, '세션을 만들지 못했어요.');

  // 2) 확인된 사용자에 대해 magic link 토큰 발급 -> verifyOtp
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const hashed = link.data?.properties?.hashed_token;
  if (link.error || !hashed) {
    console.error('[naver-auth] step=generateLink', link.error?.code ?? link.error?.status);
    throw new HttpError(500, '로그인 링크를 만들지 못했어요.');
  }

  const anonClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  let verified = await anonClient.auth.verifyOtp({ token_hash: hashed, type: 'magiclink' });
  if (verified.error || !verified.data.session) {
    console.error('[naver-auth] step=verifyOtp(magiclink)', verified.error?.code ?? verified.error?.status);
    verified = await anonClient.auth.verifyOtp({ token_hash: hashed, type: 'email' });
  }
  if (verified.error || !verified.data.session) {
    console.error('[naver-auth] step=verifyOtp(email)', verified.error?.code ?? verified.error?.status);
    throw new HttpError(500, '세션을 만들지 못했어요.');
  }
  return verified.data.session;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const clientId = Deno.env.get('NAVER_CLIENT_ID');
  const clientSecret = Deno.env.get('NAVER_CLIENT_SECRET');
  if (!clientId || !clientSecret) return json({ error: 'not_configured', message: MSG_NOT_CONFIGURED }, 503);

  const extra = (Deno.env.get('APP_REDIRECT_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // 네이버 콘솔에 등록하고 authorize 요청에 쓴 redirect_uri 와 정확히 같아야 한다.
  const selfUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/naver-auth`;

  try {
    let code: string | null;
    let stateRaw: string | null;
    const isGet = req.method === 'GET';
    if (isGet) {
      const q = new URL(req.url).searchParams;
      if (q.get('error')) throw new HttpError(400, '네이버 로그인을 취소했거나 거부했어요.');
      code = q.get('code');
      stateRaw = q.get('state');
    } else if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      code = body.code ?? null;
      stateRaw = body.state ?? null;
    } else {
      return json({ error: 'method_not_allowed' }, 405);
    }
    const state = decodeState(stateRaw);
    if (!code || !state || !isAllowedRedirect(state.r, extra)) throw new HttpError(400, '잘못된 로그인 요청이에요.');

    const session = await issueSession(code, stateRaw!, clientId, clientSecret, selfUrl);
    if (!isGet) return json({ access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in, token_type: 'bearer' });
    const location = buildRedirect(state.r, {
      access_token: session.access_token, refresh_token: session.refresh_token, expires_in: String(session.expires_in), token_type: 'bearer', state: state.n,
    });
    return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store' } });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    const message = e instanceof HttpError ? e.message : '로그인 처리 중 문제가 생겼어요.';
    if (req.method === 'GET') {
      // 브라우저 이동 중 오류: 앱 callback 으로 에러를 전달할 수 있으면 전달
      const st = decodeState(new URL(req.url).searchParams.get('state'));
      if (st && isAllowedRedirect(st.r, extra)) {
        return new Response(null, { status: 302, headers: { Location: buildRedirect(st.r, { error: 'naver_failed', error_description: message, state: st.n }) } });
      }
    }
    return json({ error: 'naver_failed', message }, status);
  }
});
