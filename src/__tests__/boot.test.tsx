import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { judgeSessionError, toApiError } from '@/lib/sessionCheck';
import { planSplash, resolveBootRoute } from '@/lib/bootRoute';
import { resolveRoute } from '@/lib/routeGuard';
import { DEMO_KEY, useAuth, WELCOME_KEY } from '@/store/useAuth';
import WelcomeScreen from '@/app/welcome';
import { WELCOME_SLIDES } from '@/lib/welcomeSlides';
import { router } from 'expo-router';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockClient = { auth: { getSession: jest.fn(), getUser: jest.fn(), signOut: jest.fn(), onAuthStateChange: jest.fn() }, from: jest.fn() };
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockClient, isSupabaseConfigured: () => true }));
const mockKakaoLogout = jest.fn();
jest.mock('@/auth/kakaoNative', () => ({ kakaoNativeLogout: () => mockKakaoLogout() }));
jest.mock('@/auth/authService', () => ({ fetchMySpaceId: jest.fn().mockResolvedValue('space-1'), deleteMyAccount: jest.fn() }));

describe('잔여 세션 판정 judgeSessionError', () => {
  it('삭제된 계정·무효 토큰은 signOut', () => {
    expect(judgeSessionError({ status: 403, code: 'user_not_found', message: 'User from sub claim in JWT does not exist' })).toBe('signOut');
    expect(judgeSessionError({ status: 401, message: 'x' })).toBe('signOut');
    expect(judgeSessionError({ status: 400, code: 'refresh_token_not_found' })).toBe('signOut');
    expect(judgeSessionError({ code: 'bad_jwt', status: 403 })).toBe('signOut');
    expect(judgeSessionError({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })).toBe('signOut');
    expect(judgeSessionError({ status: 400, message: 'Invalid Refresh Token: Already Used' })).toBe('signOut');
  });
  it('오프라인·서버 장애·JWT 만료 직후는 retry (로그아웃하지 않음)', () => {
    expect(judgeSessionError({ name: 'AuthRetryableFetchError', status: 0, message: 'Network request failed' })).toBe('retry');
    expect(judgeSessionError({ message: 'Failed to fetch' })).toBe('retry');
    expect(judgeSessionError({ status: 503 })).toBe('retry');
    expect(judgeSessionError({ code: 'PGRST301' })).toBe('retry');
  });
  it('세션과 무관한 오류·WAF 403 은 keep', () => {
    expect(judgeSessionError(null)).toBe('keep');
    expect(judgeSessionError({ status: 403, message: 'Attention Required! | Cloudflare' })).toBe('keep');
    expect(judgeSessionError({ code: '42501', message: 'permission denied' })).toBe('keep');
  });
  it('toApiError 는 코드·상태를 보존한다', () => {
    const e = toApiError({ message: 'm', code: 'user_not_found', status: 403 }, '한글');
    expect(e.message).toBe('한글');
    expect(judgeSessionError(e)).toBe('signOut');
  });
});

describe('부팅 분기', () => {
  it('세션/공간/웰컴 조합', () => {
    expect(resolveBootRoute({ hasSession: true, hasSpace: true, welcomeSeen: false })).toBe('/');
    expect(resolveBootRoute({ hasSession: true, hasSpace: false, welcomeSeen: true })).toBe('/onboarding');
    expect(resolveBootRoute({ hasSession: true, hasSpace: null, welcomeSeen: true })).toBe('/onboarding');
    expect(resolveBootRoute({ hasSession: false, hasSpace: null, welcomeSeen: false })).toBe('/welcome');
    expect(resolveBootRoute({ hasSession: false, hasSpace: null, welcomeSeen: true })).toBe('/login');
  });
  it('가드: 로그아웃 상태에서 웰컴 미열람이면 /welcome, 열람했으면 /login', () => {
    expect(resolveRoute({ status: 'signedOut', hasSpace: null, pathname: '/', welcomeSeen: false })).toBe('/welcome');
    expect(resolveRoute({ status: 'signedOut', hasSpace: null, pathname: '/', welcomeSeen: true })).toBe('/login');
    expect(resolveRoute({ status: 'signedOut', hasSpace: null, pathname: '/welcome', welcomeSeen: false })).toBeNull();
    expect(resolveRoute({ status: 'authed', hasSpace: true, pathname: '/welcome' })).toBe('/');
  });
  it('스플래시 길이: 첫 실행 길게, 재방문·웹·동작 줄이기는 짧게', () => {
    expect(planSplash({ returning: false, web: false, reduceMotion: false })).toEqual({ minMs: 1500, sequence: true });
    expect(planSplash({ returning: true, web: false, reduceMotion: false })).toEqual({ minMs: 600, sequence: false });
    expect(planSplash({ returning: false, web: true, reduceMotion: false }).sequence).toBe(false);
    expect(planSplash({ returning: false, web: false, reduceMotion: true }).sequence).toBe(false);
  });
});

let authCb: ((e: string, s: unknown) => void) | null = null;
describe('bootstrap 세션 검증', () => {
  const session = { user: { id: 'u1', email: 'a@b.c', app_metadata: { provider: 'email' } } };
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockClient.auth.signOut.mockResolvedValue({ error: null });
    mockClient.auth.onAuthStateChange.mockImplementation((cb: (e: string, s: unknown) => void) => {
      authCb = cb; // 리스너는 프로세스당 한 번만 등록되므로 처음 받은 콜백을 보관
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    });
    mockClient.from.mockReturnValue({ select: () => ({ eq: () => ({ limit: () => Promise.resolve({ data: [{ space_id: 's1' }], error: null }) }) }) });
    useAuth.setState({ status: 'loading', userId: null, hasSpace: null, welcomeSeen: true, returning: null });
  });

  it('서버에 사용자가 없으면(403 user_not_found) 로컬 세션을 정리하고 signedOut', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session } });
    mockClient.auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 403, code: 'user_not_found', message: 'User from sub claim in JWT does not exist' } });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(mockClient.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockKakaoLogout).toHaveBeenCalled();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(useAuth.getState().returning).toBe(true);
  });

  it('오프라인이면 로그아웃하지 않고 로컬 세션으로 진입, 이후 재검증', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session } });
    mockClient.auth.getUser.mockResolvedValue({ data: { user: null }, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Network request failed' } });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(mockClient.auth.signOut).not.toHaveBeenCalled();
    expect(useAuth.getState().status).toBe('authed');
    // 다음 온라인에서 사용자가 삭제된 것으로 확인되면 정리
    mockClient.auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 403, code: 'user_not_found', message: 'x' } });
    await act(async () => { await useAuth.getState().revalidateIfNeeded(); });
    expect(useAuth.getState().status).toBe('signedOut');
  });

  it('유효한 세션은 authed 로 진입', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session } });
    mockClient.auth.getUser.mockResolvedValue({ data: { user: session.user }, error: null });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(useAuth.getState().status).toBe('authed');
    expect(useAuth.getState().hasSpace).toBe(true);
  });

  it('세션이 없으면 signedOut, 웰컴 플래그를 읽는다', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: null } });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(mockClient.auth.getUser).not.toHaveBeenCalled();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(useAuth.getState().welcomeSeen).toBe(false);
    expect(useAuth.getState().returning).toBe(false);
  });

  it('예전 데모 플래그는 부팅 시 해제된다', async () => {
    await AsyncStorage.setItem(DEMO_KEY, 'demo');
    await AsyncStorage.setItem(WELCOME_KEY, '1');
    mockClient.auth.getSession.mockResolvedValue({ data: { session: null } });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(await AsyncStorage.getItem(DEMO_KEY)).toBeNull();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(useAuth.getState().welcomeSeen).toBe(true);
  });

  it('실행 중 SIGNED_OUT 이벤트(세션 소멸)도 정리한다', async () => {
    jest.useFakeTimers();
    mockClient.auth.getSession.mockResolvedValue({ data: { session } });
    mockClient.auth.getUser.mockResolvedValue({ data: { user: session.user }, error: null });
    await act(async () => { await useAuth.getState().bootstrap(); });
    expect(authCb).not.toBeNull();
    await act(async () => { authCb?.('SIGNED_OUT', null); jest.runOnlyPendingTimers(); });
    jest.useRealTimers();
    await act(async () => { await Promise.resolve(); });
    expect(useAuth.getState().status).toBe('signedOut');
  });
});

describe('웰컴 화면', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useAuth.setState({ welcomeSeen: false });
  });
  it('3장 문구·점·건너뛰기', async () => {
    await render(<WelcomeScreen />);
    for (const s of WELCOME_SLIDES) {
      expect(screen.getByText(s.title)).toBeTruthy();
      expect(screen.getByText(s.body)).toBeTruthy();
    }
    for (let i = 0; i < 3; i++) expect(screen.getByTestId(`welcome-dot-${i}`)).toBeTruthy();
    expect(screen.getByTestId('welcome-art-1')).toBeTruthy();
    expect(screen.getByText('건너뛰기')).toBeTruthy();
  });
  it('건너뛰기를 누르면 플래그 저장 후 /login', async () => {
    await render(<WelcomeScreen />);
    await act(async () => { await fireEvent.press(screen.getByTestId('welcome-skip')); });
    expect(await AsyncStorage.getItem(WELCOME_KEY)).toBe('1');
    expect(useAuth.getState().welcomeSeen).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/login');
  });
  it('승패·순위 표현이 없다', () => {
    const text = WELCOME_SLIDES.map((s) => s.title + s.body).join(' ');
    expect(text).not.toMatch(/승|패배|순위|우승|1등|점수/);
  });
});
