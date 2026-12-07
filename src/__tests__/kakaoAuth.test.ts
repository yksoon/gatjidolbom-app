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

const client = (err: unknown = null) => ({ auth: { signInWithIdToken: jest.fn(async () => ({ error: err })) } }) as never;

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
  it('성공: 해시 nonce 로 SDK 호출, 원문 nonce 로 signInWithIdToken', async () => {
    mockLogin.mockResolvedValue({ idToken: 'ID' });
    const c = client();
    expect(await signInWithKakaoNative(c)).toBe(true);
    const sent = (mockLogin.mock.calls[0][0] as { nonce: string }).nonce;
    expect(sent).toMatch(/^[0-9a-f]{64}$/);
    const arg = (c as unknown as { auth: { signInWithIdToken: jest.Mock } }).auth.signInWithIdToken.mock.calls[0][0];
    expect(arg).toMatchObject({ provider: 'kakao', token: 'ID' });
    expect(arg.nonce).toBe('01'.repeat(16));
  });
  it('취소는 false 로 조용히 종료', async () => {
    mockLogin.mockRejectedValue(new Error('ClientFailed(Cancelled)'));
    const c = client();
    expect(await signInWithKakaoNative(c)).toBe(false);
    expect((c as unknown as { auth: { signInWithIdToken: jest.Mock } }).auth.signInWithIdToken).not.toHaveBeenCalled();
  });
  it('idToken 없음/SDK 오류/Supabase 오류는 한국어 throw', async () => {
    mockLogin.mockResolvedValue({ idToken: '' });
    await expect(signInWithKakaoNative(client())).rejects.toThrow('카카오 로그인 정보를 받지 못했어요');
    mockLogin.mockRejectedValue(new Error('Network error'));
    await expect(signInWithKakaoNative(client())).rejects.toThrow('네트워크');
    mockLogin.mockResolvedValue({ idToken: 'ID' });
    await expect(signInWithKakaoNative(client({ message: 'Failed to fetch' }))).rejects.toThrow('네트워크');
  });
  it('로그아웃 실패는 무시', async () => {
    mockLogout.mockRejectedValue(new Error('x'));
    await expect(kakaoNativeLogout()).resolves.toBeUndefined();
    expect(mockLogout).toHaveBeenCalled();
  });
  it('플랫폼 분기: 네이티브 카카오=SDK, 웹 카카오=OAuth', async () => {
    mockLogin.mockResolvedValue({ idToken: 'ID' });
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
