/** 계정 카드용 순수 함수: 로그인 공급자 판별 + 이메일 표시 규칙. */
export type AuthProviderKind = 'apple' | 'google' | 'kakao' | 'naver' | 'email' | 'unknown';

interface UserLike {
  email?: string | null;
  app_metadata?: { provider?: string; providers?: string[] } | null;
  user_metadata?: { provider?: string } | null;
}

const KNOWN: AuthProviderKind[] = ['apple', 'google', 'kakao', 'naver', 'email'];
const NAVER_FAKE = /^naver_.*@naver\.gatjidolbom\.invalid$/i;
const APPLE_RELAY = /@privaterelay\.appleid\.com$/i;

export function isNaverSyntheticEmail(email?: string | null): boolean {
  return !!email && NAVER_FAKE.test(email);
}
export function isApplePrivateRelay(email?: string | null): boolean {
  return !!email && APPLE_RELAY.test(email);
}

/** app_metadata.provider 우선, 없으면 providers 의 첫 소셜, 네이버는 가상 이메일/메타데이터로 보정. */
export function detectAuthProvider(user: UserLike | null | undefined): AuthProviderKind {
  if (!user) return 'unknown';
  const main = (user.app_metadata?.provider ?? '').toLowerCase();
  const all = (user.app_metadata?.providers ?? []).map((p) => p.toLowerCase());
  if (main === 'naver' || user.user_metadata?.provider === 'naver' || isNaverSyntheticEmail(user.email)) return 'naver';
  if ((KNOWN as string[]).includes(main)) return main as AuthProviderKind;
  const social = all.find((p) => (KNOWN as string[]).includes(p) && p !== 'email');
  if (social) return social as AuthProviderKind;
  if (all.includes('email')) return 'email';
  return 'unknown';
}

const NAME: Record<AuthProviderKind, string> = { apple: 'Apple', google: 'Google', kakao: '카카오', naver: '네이버', email: '이메일', unknown: '' };

export function providerPhrase(p: AuthProviderKind): string {
  if (p === 'unknown') return '로그인 중';
  // 받침 유무: Apple/카카오/네이버/Google/이메일 모두 '로'
  return `${NAME[p]}로 로그인 중`;
}

/** "엄마 · Apple로 로그인 중" */
export function accountLabel(p: AuthProviderKind, displayName?: string | null): string {
  const base = providerPhrase(p);
  const n = displayName?.trim();
  return n ? `${n} · ${base}` : base;
}

/** 릴레이/가상 이메일은 숨기고 보조 문구, 실제 이메일은 그대로. */
export function displayEmail(email: string | null | undefined, p: AuthProviderKind): string {
  if (!email || isNaverSyntheticEmail(email)) return p === 'naver' ? '이메일 비공개(네이버 로그인)' : '이메일 정보 없음';
  if (isApplePrivateRelay(email)) return '이메일 비공개(Apple 이메일 가리기)';
  return email;
}

export const PROVIDER_BADGE: Record<AuthProviderKind, { icon: string; bg: string; fg: string; border?: string }> = {
  apple: { icon: 'logo-apple', bg: '#000000', fg: '#FFFFFF' },
  kakao: { icon: 'chatbubble', bg: '#FEE500', fg: 'rgba(0,0,0,0.85)' },
  naver: { icon: 'leaf', bg: '#03C75A', fg: '#FFFFFF' },
  google: { icon: 'logo-google', bg: '#FFFFFF', fg: '#1F1F1F', border: '#DADCE0' },
  email: { icon: 'mail', bg: '#EFEAE0', fg: '#5B5346' },
  unknown: { icon: 'person', bg: '#EFEAE0', fg: '#5B5346' },
};
