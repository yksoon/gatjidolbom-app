// Supabase Edge Function (Deno): 카카오 SDK accessToken -> Supabase 세션 발급
//
// 배경: 카카오 id_token 에는 email_verified 클레임이 없어 signInWithIdToken 이 422(provider_email_needs_verification)로 실패한다.
// 흐름: 앱이 POST {access_token} -> 카카오 토큰 정보(app_id 검증) -> 사용자 조회 -> 가상 이메일 사용자 생성/갱신 -> magic link -> 세션 JSON.
// 시크릿: 별도 키 없음 (SUPABASE_* 는 런타임 자동 주입). verify_jwt=true 이므로 앱의 anon 키 Authorization 헤더로 호출한다.
import { HttpError, issueSessionForEmail } from '../_shared/session.ts';
import { buildKakaoMetadata, isOurKakaoApp, kakaoSyntheticEmail, MSG_KAKAO_AUTH_FAILED, MSG_KAKAO_WRONG_APP, type KakaoMe } from './helpers.ts';

declare const Deno: { serve(h: (req: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const accessToken = typeof body?.access_token === 'string' ? body.access_token : '';
    if (!accessToken) throw new HttpError(400, '잘못된 로그인 요청이에요.');

    // 다른 앱에서 발급된 토큰 재사용 방지
    const info = await kakaoGet<{ app_id?: number | string }>('/v1/user/access_token_info', accessToken, 'tokenInfo');
    if (!isOurKakaoApp(info)) {
      console.error('[kakao-auth] step=appId mismatch');
      throw new HttpError(401, MSG_KAKAO_WRONG_APP);
    }
    const me = await kakaoGet<KakaoMe>('/v2/user/me', accessToken, 'userMe');
    if (me.id === undefined || me.id === null) throw new HttpError(401, MSG_KAKAO_AUTH_FAILED);

    const { app_metadata, user_metadata } = buildKakaoMetadata(me);
    const session = await issueSessionForEmail({ tag: 'kakao-auth', email: kakaoSyntheticEmail(me.id), app_metadata, user_metadata });
    return json({ access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in, token_type: 'bearer' });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    const message = e instanceof HttpError ? e.message : '로그인 처리 중 문제가 생겼어요.';
    return json({ error: 'kakao_failed', message }, status);
  }
});
