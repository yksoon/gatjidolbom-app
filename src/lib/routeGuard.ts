export type AuthStatus = 'loading' | 'signedOut' | 'demo' | 'authed';

export interface GuardInput {
  status: AuthStatus;
  /** authed 일 때 소속 공간 유무 (null = 확인 중) */
  hasSpace: boolean | null;
  /** expo-router usePathname() 값, 예: '/', '/login', '/calendar' */
  pathname: string;
}

const isCallback = (p: string) => p === '/auth/callback' || p.startsWith('/auth/callback/');

/** 이동해야 할 경로를 반환한다. null 이면 현재 화면 유지. */
export function resolveRoute({ status, hasSpace, pathname }: GuardInput): string | null {
  if (status === 'loading') return null;
  if (isCallback(pathname)) return null; // 콜백 화면이 직접 세션을 처리하고 이동한다
  const onLogin = pathname === '/login';
  const onOnboarding = pathname === '/onboarding';
  if (status === 'signedOut') return onLogin ? null : '/login';
  if (status === 'demo') return onLogin || onOnboarding ? '/' : null;
  // authed
  if (hasSpace === null) return null;
  if (!hasSpace) return onOnboarding ? null : '/onboarding';
  return onLogin || onOnboarding ? '/' : null;
}
