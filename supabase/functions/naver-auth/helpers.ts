// naver-auth 의 순수 함수 (Deno API 미사용 -> Jest 로도 테스트한다).

export interface NaverState {
  /** 로그인 완료 후 돌아갈 앱 주소 (웹: origin/auth/callback, 앱: gatjidolbom://auth/callback) */
  r: string;
  /** 클라이언트가 만든 난수. 돌아올 때 그대로 echo 해서 클라이언트가 CSRF 를 검증한다. */
  n: string;
}

function b64urlToString(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function decodeState(state: string | null | undefined): NaverState | null {
  if (!state) return null;
  try {
    const o = JSON.parse(b64urlToString(state));
    if (typeof o?.r === 'string' && typeof o?.n === 'string' && o.n.length >= 8) return { r: o.r, n: o.n };
  } catch {
    /* fallthrough */
  }
  return null;
}

const PRIVATE_HOST = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+)$/;

/**
 * 토큰이 담긴 URL 로 redirect 하므로 open redirect 를 막는다.
 * 허용: 앱 스킴, 사설망/Tailscale 주소(개발 프리뷰), 환경변수 APP_REDIRECT_ORIGINS(쉼표 구분 origin)에 등록된 origin.
 * 경로는 항상 /auth/callback 이어야 한다.
 */
export function isAllowedRedirect(redirect: string, extraOrigins: string[] = []): boolean {
  let u: URL;
  try {
    u = new URL(redirect);
  } catch {
    return false;
  }
  if (u.protocol === 'gatjidolbom:') return u.host === 'auth' && u.pathname === '/callback';
  if (u.pathname !== '/auth/callback') return false;
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (extraOrigins.includes(u.origin)) return true;
  return u.protocol === 'http:' && PRIVATE_HOST.test(u.hostname);
}

/** 네이버는 이메일을 못 받을 수 있고 계정 탈취 위험이 있어, 항상 네이버 고유 ID 기반의 가상 이메일로 계정을 만든다. */
export function syntheticEmail(naverId: string): string {
  return `naver_${naverId.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}@naver.gatjidolbom.invalid`;
}

export function buildRedirect(redirect: string, params: Record<string, string>): string {
  const hash = new URLSearchParams(params).toString();
  return `${redirect}#${hash}`;
}

export const MSG_NOT_CONFIGURED = '네이버 로그인 키가 아직 서버에 연결되지 않았어요. 잠시 후 다시 시도해 주세요.';

/** admin.createUser 가 "이미 있는 이메일" 로 실패했는지 판별한다. */
export function isEmailExistsError(err: { code?: string; status?: number; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === 'email_exists' || err.code === 'user_already_exists') return true;
  return err.status === 422 && /already|registered|exists/i.test(err.message ?? '');
}
