/** 계정 카드용 순수 함수: 로그인 공급자 판별 + 이메일 표시 규칙. */
import { t } from '@/i18n';
export type AuthProviderKind = 'apple' | 'google' | 'kakao' | 'naver' | 'email' | 'unknown';

interface UserLike {
  email?: string | null;
  app_metadata?: { provider?: string; providers?: string[] } | null;
  user_metadata?: { provider?: string; naver_email?: string | null; kakao_email?: string | null } | null;
}

const KNOWN: AuthProviderKind[] = ['apple', 'google', 'kakao', 'naver', 'email'];
const NAVER_FAKE = /^naver_.*@naver\.gatjidolbom\.invalid$/i;
const KAKAO_FAKE = /^kakao_.*@kakao\.gatjidolbom\.invalid$/i;
const APPLE_RELAY = /@privaterelay\.appleid\.com$/i;

export function isNaverSyntheticEmail(email?: string | null): boolean {
  return !!email && NAVER_FAKE.test(email);
}
export function isKakaoSyntheticEmail(email?: string | null): boolean {
  return !!email && KAKAO_FAKE.test(email);
}
export function isApplePrivateRelay(email?: string | null): boolean {
  return !!email && APPLE_RELAY.test(email);
}

/** app_metadata.provider 우선, 없으면 providers 의 첫 소셜, 네이버는 가상 이메일/메타데이터로 보정. */
export function detectAuthProvider(user: UserLike | null | undefined): AuthProviderKind {
  if (!user) return 'unknown';
  const main = (user.app_metadata?.provider ?? '').toLowerCase();
  const all = (user.app_metadata?.providers ?? []).map((p) => p.toLowerCase());
  if (main === 'kakao' || user.user_metadata?.provider === 'kakao' || isKakaoSyntheticEmail(user.email)) return 'kakao';
  if (main === 'naver' || user.user_metadata?.provider === 'naver' || isNaverSyntheticEmail(user.email)) return 'naver';
  if ((KNOWN as string[]).includes(main)) return main as AuthProviderKind;
  const social = all.find((p) => (KNOWN as string[]).includes(p) && p !== 'email');
  if (social) return social as AuthProviderKind;
  if (all.includes('email')) return 'email';
  return 'unknown';
}

const providerName = (p: Exclude<AuthProviderKind, 'unknown'>): string => t(`auth.provider_${p}`);

export function providerPhrase(p: AuthProviderKind): string {
  if (p === 'unknown') return t('auth.signedIn');
  return t('auth.signedInWith', { name: providerName(p) });
}

/** "엄마 · Apple로 로그인 중" */
export function accountLabel(p: AuthProviderKind, displayName?: string | null): string {
  const base = providerPhrase(p);
  const n = displayName?.trim();
  return n ? `${n} · ${base}` : base;
}

/** 계정 카드에 보일 실제 이메일: 네이버·카카오는 가상 이메일 대신 user_metadata 의 실제 이메일, 그 외는 user.email. 없으면 null. */
export function accountEmail(user: UserLike | null | undefined): string | null {
  if (!user) return null;
  const p = detectAuthProvider(user);
  if (p === 'naver') return user.user_metadata?.naver_email || null;
  if (p === 'kakao') return user.user_metadata?.kakao_email || null;
  return isNaverSyntheticEmail(user.email) || isKakaoSyntheticEmail(user.email) ? null : (user.email ?? null);
}

/** 릴레이/가상 이메일은 숨기고 보조 문구, 실제 이메일은 그대로. */
export function displayEmail(email: string | null | undefined, p: AuthProviderKind): string {
  if (!email || isNaverSyntheticEmail(email) || isKakaoSyntheticEmail(email)) {
    if (p === 'naver') return t('auth.noEmailVia', { name: providerName('naver') });
    if (p === 'kakao') return t('auth.noEmailVia', { name: providerName('kakao') });
    return t('auth.noEmail');
  }
  if (isApplePrivateRelay(email)) return t('auth.emailPrivate');
  return email;
}
