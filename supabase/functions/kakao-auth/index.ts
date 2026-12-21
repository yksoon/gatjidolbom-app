// Supabase Edge Function (Deno): 카카오 SDK accessToken -> Supabase 세션 발급
//
// 배경: 카카오 id_token 에는 email_verified 클레임이 없어 signInWithIdToken 이 422(provider_email_needs_verification)로 실패한다.
// 흐름: 앱이 POST {access_token} -> 카카오 토큰 정보(app_id 검증) -> 사용자 조회 -> 가상 이메일 사용자 생성/갱신 -> magic link -> 세션 JSON.
// 웹: 브라우저가 kauth.kakao.com/oauth/authorize?scope=account_email&redirect_uri=<이 함수 URL>&state=<base64url({r,n})> 로 이동 -> GET ?code&state 로 돌아옴
//   -> code 교환 -> 같은 세션 발급 -> 앱 /auth/callback#access_token=... 로 302 (naver-auth 와 동일 패턴).
// 시크릿: 앱(POST)은 별도 키 없음. 웹(GET code 교환)만 KAKAO_REST_API_KEY, (선택) KAKAO_CLIENT_SECRET, (선택) APP_REDIRECT_ORIGINS. SUPABASE_* 는 런타임 자동 주입. verify_jwt=true 이므로 앱의 anon 키 Authorization 헤더로 호출한다.
import { HttpError, issueSessionForEmail } from '../_shared/session.ts';
import { buildRedirect, decodeState } from '../naver-auth/helpers.ts';
import { buildKakaoMetadata, isAllowedKakaoRedirect, isOurKakaoApp, kakaoSyntheticEmail, MSG_KAKAO_AUTH_FAILED, MSG_KAKAO_NOT_CONFIGURED, MSG_KAKAO_WRONG_APP, type KakaoMe } from './helpers.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

async function kakaoGet<T>(path: string, accessToken: string, step: string): Promise<T> {
  const res = await fetch(`https://kapi.kakao.com${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    console.error(`[kakao-auth] step=${step}`, res.status);
    throw new HttpError(401, MSG_KAKAO_AUTH_FAILED);
  }
  return body as T;
}

async function sessionForAccessToken(accessToken: string) {
  // 다른 앱에서 발급된 토큰 재사용 방지
  const info = await kakaoGet<{ app_id?: number | string }>('/v1/user/access_token_info', accessToken, 'tokenInfo');
  if (!isOurKakaoApp(info)) {
    console.error('[kakao-auth] step=appId mismatch');
    throw new HttpError(401, MSG_KAKAO_WRONG_APP);
  }
  const me = await kakaoGet<KakaoMe>('/v2/user/me', accessToken, 'userMe');
  if (me.id === undefined || me.id === null) throw new HttpError(401, MSG_KAKAO_AUTH_FAILED);

  const { app_metadata, user_metadata } = buildKakaoMetadata(me);
  return issueSessionForEmail({ tag: 'kakao-auth', email: kakaoSyntheticEmail(me.id), app_metadata, user_metadata });
}

async function exchangeCode(code: string, restKey: string, selfUrl: string): Promise<string> {
  const form = new URLSearchParams({ grant_type: 'authorization_code', client_id: restKey, redirect_uri: selfUrl, code });
  const secret = Deno.env.get('KAKAO_CLIENT_SECRET');
  if (secret) form.set('client_secret', secret);
  const res = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body: form,
  });
  const token = await res.json().catch(() => ({}));
  if (!res.ok || !token.access_token) {
    console.error('[kakao-auth] step=codeExchange', res.status);
    throw new HttpError(401, MSG_KAKAO_AUTH_FAILED);
  }
  return token.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const extra = (Deno.env.get('APP_REDIRECT_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

  if (req.method === 'GET') {
    // 웹 로그인: 카카오가 브라우저를 code 와 함께 돌려보낸다.
    const q = new URL(req.url).searchParams;
    const stateRaw = q.get('state');
    const state = decodeState(stateRaw);
    const fail = (message: string, status: number) => {
      if (state && isAllowedKakaoRedirect(state.r, extra)) {
        return new Response(null, { status: 302, headers: { Location: buildRedirect(state.r, { error: 'kakao_failed', error_description: message, state: state.n }), 'Cache-Control': 'no-store' } });
      }
      return json({ error: 'kakao_failed', message }, status);
    };
    try {
      const restKey = Deno.env.get('KAKAO_REST_API_KEY');
      if (!restKey) return json({ error: 'not_configured', message: MSG_KAKAO_NOT_CONFIGURED }, 503);
      if (q.get('error')) throw new HttpError(400, '카카오 로그인을 취소했거나 거부했어요.');
      const code = q.get('code');
      if (!code || !state || !isAllowedKakaoRedirect(state.r, extra)) throw new HttpError(400, '잘못된 로그인 요청이에요.');
      const selfUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/kakao-auth`;
      const session = await sessionForAccessToken(await exchangeCode(code, restKey, selfUrl));
      const location = buildRedirect(state.r, {
        access_token: session.access_token, refresh_token: session.refresh_token, expires_in: String(session.expires_in), token_type: 'bearer', state: state.n,
      });
      return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store' } });
    } catch (e) {
      return fail(e instanceof HttpError ? e.message : '로그인 처리 중 문제가 생겼어요.', e instanceof HttpError ? e.status : 500);
    }
  }

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const accessToken = typeof body?.access_token === 'string' ? body.access_token : '';
    if (!accessToken) throw new HttpError(400, '잘못된 로그인 요청이에요.');
    const session = await sessionForAccessToken(accessToken);
    return json({ access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in, token_type: 'bearer' });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    const message = e instanceof HttpError ? e.message : '로그인 처리 중 문제가 생겼어요.';
    return json({ error: 'kakao_failed', message }, status);
  }
});
