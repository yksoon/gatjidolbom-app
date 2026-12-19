import { usePendingInvite } from '@/lib/pendingInvite';

/**
 * 시스템(딥링크)으로 들어온 경로를 앱 라우트로 바꾸는 순수 함수.
 * 카카오 로그인 취소 시 `gatjidolbom:///oauth?error=access_denied` 처럼 앱 라우트가 아닌 인증 잔여 URL 이 들어와도
 * "Unmatched Route" 화면이 뜨지 않도록 현재 흐름(로그인/홈)으로 돌린다. `/auth/callback` 은 그대로 통과한다.
 */
export type NativeIntentAuth = 'loading' | 'signedOut' | 'authed';

/** 경로 부분만 추출 (스킴·호스트·쿼리·해시 제거). 카카오 `kakao{키}://oauth` 는 호스트가 oauth 이므로 경로로 취급한다. */
function pathOf(raw: string): string {
  const m = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)/i.exec(raw);
  if (m) {
    const [, scheme, host, rest] = m;
    if (/^kakao[0-9a-z]*$/i.test(scheme)) return `/${host || rest.replace(/^\/+/, '')}`;
    return `/${[host, rest.replace(/^\/+/, '')].filter(Boolean).join('/')}`;
  }
  const p = raw.split(/[?#]/)[0];
  return p.startsWith('/') ? p.replace(/\/{2,}/g, '/') : `/${p}`;
}

const isOauthResidue = (p: string) => /^\/(oauth|kakaolink|kakao[0-9a-z]*)(\/|$)/i.test(p);

export function mapNativePath(raw: string, status: NativeIntentAuth): string {
  const path = pathOf(raw);
  if (path === '/auth/callback' || path.startsWith('/auth/callback/')) return raw; // 기존 로그인 복귀 흐름
  if (path === '/invite' || path === '/invite/') {
    // 초대 링크: 코드를 보관하고 홈으로 보낸다(이후 기존 가드가 로그인/온보딩/홈으로 분기)
    const q = /[?&]code=([^&#]*)/.exec(raw);
    let code = '';
    try {
      code = q ? decodeURIComponent(q[1]) : '';
    } catch {
      code = '';
    }
    usePendingInvite.getState().capture(code);
    return '/';
  }
  if (isOauthResidue(path)) return status === 'authed' ? '/' : '/login';
  return raw;
}
