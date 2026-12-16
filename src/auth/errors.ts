import { t } from '@/i18n';
import { allowRawHangul, mapServerMessage } from '@/i18n/serverErrors';

const HANGUL = /[가-힣]/;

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
  const hint = origin ? t('errors.wafHintOrigin', { origin }) : t('errors.wafHintTailscale');
  return t('errors.waf', { hint });
}

function withCode(msg: string, e: AuthErrorLike): string {
  const c = shortCode(e);
  return c ? `${msg} ${t('errors.codeSuffix', { code: c })}` : msg;
}

const shortCode = (e: AuthErrorLike): string | null => {
  const c = e.status ?? e.code ?? null;
  return c !== null && /^[\w.-]{1,40}$/.test(String(c)) ? String(c) : null;
};

/** Supabase/RPC 오류(문자열 또는 AuthError)를 현재 언어의 안내로. 이미 한글(서버 RPC 예외 메시지)이면 그대로 쓴다. */
export function mapAuthError(input: string | AuthErrorLike | null | undefined, previewHost: string | null | undefined = readPreviewHost()): string {
  const err: AuthErrorLike = typeof input === 'string' || input == null ? { message: input } : input;
  const m = (err.message ?? '').trim();
  const mapped = m ? mapServerMessage(m) : null;
  if (mapped) return mapped;
  if (m && HANGUL.test(m)) return allowRawHangul() ? m : withCode(t('errors.generic'), err); // 표 밖 한글은 ko 에서만 원문
  if (isWafBlock(err)) return wafMessage(previewHost);
  if (!m) return withCode(t('errors.generic'), err);
  const l = m.toLowerCase();
  if (l.includes('invalid login credentials')) return t('errors.invalidCredentials');
  if (l.includes('email not confirmed')) return t('errors.emailNotConfirmed');
  if (l.includes('already registered') || l.includes('already been registered')) return t('errors.alreadyRegistered');
  if (l.includes('password should be') || l.includes('weak password')) return t('errors.weakPassword');
  if (l.includes('valid email') || l.includes('invalid email')) return t('errors.invalidEmail');
  if (l.includes('rate limit') || l.includes('too many')) return t('errors.rateLimit');
  if (l.includes('provider is not enabled') || l.includes('unsupported provider')) return t('errors.providerOff');
  if (l.includes('failed to fetch') || l.includes('network')) return t('errors.network');
  if (l.includes('not authenticated') || l.includes('jwt')) return t('errors.notAuthenticated');
  return withCode(t('errors.generic'), err);
}
