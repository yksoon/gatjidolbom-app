import { resolveBootRoute } from './bootRoute';

export type AuthStatus = 'loading' | 'signedOut' | 'demo' | 'authed';

export interface GuardInput {
  status: AuthStatus;
  /** authed 일 때 소속 공간 유무 (null = 확인 중) */
  hasSpace: boolean | null;
  /** 웰컴(첫 소개)을 본 적이 있는가 (기본 true: 플래그 확인 전에는 화면을 바꾸지 않는다) */
  welcomeSeen?: boolean;
  /** expo-router usePathname() 값, 예: '/', '/login', '/calendar' */
  pathname: string;
}

const isCallback = (p: string) => p === '/auth/callback' || p.startsWith('/auth/callback/');

/** 이동해야 할 경로를 반환한다. null 이면 현재 화면 유지. */
export function resolveRoute({ status, hasSpace, pathname, welcomeSeen = true }: GuardInput): string | null {
  if (status === 'loading') return null;
  if (isCallback(pathname)) return null; // 콜백 화면이 직접 세션을 처리하고 이동한다
  const onLogin = pathname === '/login' || pathname === '/welcome';
  const onOnboarding = pathname === '/onboarding';
  if (status === 'signedOut') return onLogin ? null : resolveBootRoute({ hasSession: false, hasSpace: null, welcomeSeen });
  if (status === 'demo') return onLogin || onOnboarding ? '/' : null;
  // authed
  if (hasSpace === null) return null;
  if (!hasSpace) return onOnboarding ? null : '/onboarding';
  return onLogin || onOnboarding ? '/' : null;
}
