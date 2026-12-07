import { isKakaoCancel, kakaoNativeLogout, mapKakaoError, signInWithKakaoNative } from '@/auth/kakaoNative';
import { signInByPlatform } from '@/auth/platformSignIn';

const mockLogin = jest.fn();
const mockLogout = jest.fn();
jest.mock('@react-native-seoul/kakao-login', () => ({ login: (...a: unknown[]) => mockLogin(...a), logout: () => mockLogout() }));
jest.mock('expo-apple-authentication', () => ({ isAvailableAsync: jest.fn(), signInAsync: jest.fn(), AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 } }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  digestStringAsync: jest.fn(async (_a: string, s: string) => require('crypto').createHash('sha256').update(s).digest('hex')),
  getRandomValues: (a: Uint8Array) => a.fill(1),
}));
const mockOAuth = jest.fn();
jest.mock('@/auth/authService', () => ({ signInWithProvider: (...a: unknown[]) => mockOAuth(...a) }));

const client = (opts: { fnError?: unknown; data?: unknown; setErr?: unknown } = {}) =>
  ({
    functions: { invoke: jest.fn(async () => ({ data: opts.fnError ? null : (opts.data ?? { access_token: 'A', refresh_token: 'R' }), error: opts.fnError ?? null })) },
    auth: { setSession: jest.fn(async () => ({ error: opts.setErr ?? null })) },
  }) as never;
type Mocked = { functions: { invoke: jest.Mock }; auth: { setSession: jest.Mock } };

beforeEach(() => jest.clearAllMocks());

describe('카카오 네이티브 로그인', () => {
  it('취소 판별', () => {
    expect(isKakaoCancel(new Error('ClientFailed(Cancelled): user cancelled'))).toBe(true);
    expect(isKakaoCancel({ code: 'E_CANCELLED_OPERATION' })).toBe(true);
    expect(isKakaoCancel(new Error('User canceled login.'))).toBe(true);
    expect(isKakaoCancel(new Error('network'))).toBe(false);
    expect(isKakaoCancel(null)).toBe(false);
  });
  it('오류 한국어 매핑', () => {
    expect(mapKakaoError(new Error('ClientFailed(MustInitAppKey): x'))).toMatch(/설정/);
    expect(mapKakaoError(new Error('Network is unreachable'))).toMatch(/네트워크/);
    expect(mapKakaoError(new Error('access_denied'))).toMatch(/동의/);
    expect(mapKakaoError(new Error('???'))).toMatch(/카카오 로그인에 실패/);
  });
  it('성공: accessToken 을 kakao-auth 로 보내고 받은 세션을 setSession', async () => {
    mockLogin.mockResolvedValue({ accessToken: 'AT', idToken: 'ID' });
    const c = client();
    expect(await signInWithKakaoNative(c)).toBe(true);
    const m = c as unknown as Mocked;
    expect(m.functions.invoke).toHaveBeenCalledWith('kakao-auth', { body: { access_token: 'AT' } });
    expect(m.auth.setSession).toHaveBeenCalledWith({ access_token: 'A', refresh_token: 'R' });
  });
  it('취소는 false 로 조용히 종료', async () => {
    mockLogin.mockRejectedValue(new Error('ClientFailed(Cancelled)'));
    const c = client();
    expect(await signInWithKakaoNative(c)).toBe(false);
    expect((c as unknown as Mocked).functions.invoke).not.toHaveBeenCalled();
  });
  it('토큰 없음/SDK 오류/함수 오류/세션 누락은 한국어 throw', async () => {
    mockLogin.mockResolvedValue({ accessToken: '' });
    await expect(signInWithKakaoNative(client())).rejects.toThrow('카카오 로그인 정보를 받지 못했어요');
    mockLogin.mockRejectedValue(new Error('Network error'));
    await expect(signInWithKakaoNative(client())).rejects.toThrow('네트워크');
    mockLogin.mockResolvedValue({ accessToken: 'AT' });
    const withBody = { message: 'x', context: { json: async () => ({ message: '카카오 인증에 실패했어요. 다시 시도해 주세요.' }) } };
    await expect(signInWithKakaoNative(client({ fnError: withBody }))).rejects.toThrow('카카오 인증에 실패');
    await expect(signInWithKakaoNative(client({ fnError: new Error('Failed to fetch') }))).rejects.toThrow('네트워크');
    await expect(signInWithKakaoNative(client({ data: {} }))).rejects.toThrow('카카오 로그인 정보를 받지 못했어요');
    await expect(signInWithKakaoNative(client({ setErr: { message: 'Failed to fetch' } }))).rejects.toThrow('네트워크');
  });
  it('로그아웃 실패는 무시', async () => {
    mockLogout.mockRejectedValue(new Error('x'));
    await expect(kakaoNativeLogout()).resolves.toBeUndefined();
    expect(mockLogout).toHaveBeenCalled();
  });
  it('플랫폼 분기: 네이티브 카카오=SDK, 웹 카카오=OAuth', async () => {
    mockLogin.mockResolvedValue({ accessToken: 'AT' });
    mockOAuth.mockResolvedValue(false);
    expect(await signInByPlatform(client(), 'kakao', 'ios')).toBe(true);
    expect(await signInByPlatform(client(), 'kakao', 'android')).toBe(true);
    expect(mockOAuth).not.toHaveBeenCalled();
    await signInByPlatform(client(), 'kakao', 'web');
    expect(mockOAuth).toHaveBeenCalledTimes(1);
    await signInByPlatform(client(), 'google', 'ios');
    expect(mockOAuth).toHaveBeenCalledTimes(2);
  });
});
