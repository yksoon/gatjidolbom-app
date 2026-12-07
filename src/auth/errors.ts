const HANGUL = /[가-힣]/;

const GENERIC = '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';

/** supabase-js AuthError 등에서 필요한 필드만 (토큰·본문은 담지 않는다). */
export type AuthErrorLike = { message?: string | null; status?: number | null; code?: string | null; name?: string | null };

/** 미리보기용 이름 주소(공개 env). 스킴 유무와 상관없이 http(s)://host[:port] 로 정리. */
export function previewOrigin(host: string | null | undefined): string | null {
  const h = (host ?? '').trim().replace(/\/+$/, '');
  if (!h || /\s/.test(h)) return null;
  return /^https?:\/\//i.test(h) ? h : `http://${h}`;
}

export function readPreviewHost(): string | undefined {
  return process.env.EXPO_PUBLIC_PREVIEW_HOST;
}

/** Cloudflare WAF 등 앞단 차단(403/HTML 응답/JSON 파싱 실패)인지 판별. */
export function isWafBlock(e: AuthErrorLike): boolean {
  const l = (e.message ?? '').toLowerCase();
  return (
    e.status === 403 ||
    l.includes('attention required') ||
    l.includes('cloudflare') ||
    l.includes('<!doctype') ||
    l.includes('<html') ||
    l.includes("unexpected token '<'") ||
    l.includes('unexpected token <') ||
    l.includes('is not valid json') ||
    e.name === 'AuthUnknownError'
  );
}

function wafMessage(host: string | null | undefined): string {
  const origin = previewOrigin(host);
  const hint = origin ? `IP 주소 대신 ${origin} 주소로 접속해 주세요.` : 'IP 주소 대신 Tailscale 이름 주소(…ts.net)로 접속해 주세요.';
  return `보안 필터가 요청을 막았어요. ${hint}`;
}

function withCode(msg: string, e: AuthErrorLike): string {
  const c = shortCode(e);
  return c ? `${msg} (오류 코드: ${c})` : msg;
}

const shortCode = (e: AuthErrorLike): string | null => {
  const c = e.status ?? e.code ?? null;
  return c !== null && /^[\w.-]{1,40}$/.test(String(c)) ? String(c) : null;
};

/** Supabase/RPC 오류(문자열 또는 AuthError)를 한국어 안내로. 이미 한국어(RPC 예외 메시지)면 그대로 쓴다. */
export function mapAuthError(input: string | AuthErrorLike | null | undefined, previewHost: string | null | undefined = readPreviewHost()): string {
  const err: AuthErrorLike = typeof input === 'string' || input == null ? { message: input } : input;
  const m = (err.message ?? '').trim();
  if (m && HANGUL.test(m)) return m;
  if (isWafBlock(err)) return wafMessage(previewHost);
  if (!m) return withCode(GENERIC, err);
  const l = m.toLowerCase();
  if (l.includes('invalid login credentials')) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (l.includes('email not confirmed')) return '메일함의 확인 링크를 먼저 눌러 주세요.';
  if (l.includes('already registered') || l.includes('already been registered')) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (l.includes('password should be') || l.includes('weak password')) return '비밀번호는 6자 이상으로 적어 주세요.';
  if (l.includes('valid email') || l.includes('invalid email')) return '이메일 형식을 확인해 주세요.';
  if (l.includes('rate limit') || l.includes('too many')) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
  if (l.includes('provider is not enabled') || l.includes('unsupported provider')) return '아직 이 로그인 방법이 서버에서 켜지지 않았어요.';
  if (l.includes('failed to fetch') || l.includes('network')) return '네트워크 연결을 확인해 주세요.';
  if (l.includes('not authenticated') || l.includes('jwt')) return '로그인이 필요해요. 다시 로그인해 주세요.';
  return withCode(GENERIC, err);
}
