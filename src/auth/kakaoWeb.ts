/** 카카오 웹 로그인: 브라우저 -> 카카오 authorize(scope=account_email 만) -> Edge Function(kakao-auth GET) -> 앱 /auth/callback#access_token=... */
import { encodeNaverState } from './naver';

export function kakaoFunctionUrl(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/kakao-auth`;
}

export function buildKakaoAuthorizeUrl(opts: { restKey: string; supabaseUrl: string; redirectTo: string; nonce: string }): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: opts.restKey,
    redirect_uri: kakaoFunctionUrl(opts.supabaseUrl),
    scope: 'account_email', // 닉네임·프로필 사진은 요청하지 않는다
    state: encodeNaverState(opts.redirectTo, opts.nonce),
  });
  return `https://kauth.kakao.com/oauth/authorize?${q}`;
}

/** 카카오 웹 흐름의 state(nonce) 검증: 저장값이 없거나 불일치하면 거부. */
export function isKakaoStateValid(saved: string | null | undefined, state: string | null | undefined): boolean {
  return !!saved && !!state && saved === state;
}
