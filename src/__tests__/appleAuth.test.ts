import { composeFullName, hashNonce, isAppleCancel } from '@/auth/appleNative';
import { isProviderEnabled, loginBlockReason } from '@/auth/providers';

jest.mock('expo-apple-authentication', () => ({ isAvailableAsync: jest.fn(), signInAsync: jest.fn(), AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 } }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  digestStringAsync: jest.fn(async (_a: string, s: string) => require('crypto').createHash('sha256').update(s).digest('hex')),
  getRandomValues: (a: Uint8Array) => a,
}));

describe('Apple 로그인 보조 로직', () => {
  it('nonce 는 SHA-256 hex 로 해시된다', async () => {
    expect(await hashNonce('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('취소 코드는 조용히 처리 대상', () => {
    expect(isAppleCancel({ code: 'ERR_REQUEST_CANCELED' })).toBe(true);
    expect(isAppleCancel(new Error('x'))).toBe(false);
  });
  it('이름 합성', () => {
    expect(composeFullName({ familyName: '김', givenName: '지영' })).toBe('김지영');
    expect(composeFullName({ familyName: null, givenName: null })).toBeNull();
    expect(composeFullName(null)).toBeNull();
  });
  it('플랫폼별 버튼 활성: iOS 는 플래그 무관, 웹/Android 는 플래그 기준', () => {
    expect(isProviderEnabled('apple', {}, 'ios')).toBe(true);
    expect(isProviderEnabled('apple', {}, 'web')).toBe(false);
    expect(isProviderEnabled('apple', {}, 'android')).toBe(false);
    expect(isProviderEnabled('apple', { EXPO_PUBLIC_AUTH_APPLE_ENABLED: 'true' }, 'android')).toBe(true);
    expect(loginBlockReason('apple', { serverConfigured: true, env: {}, os: 'ios' })).toBeNull();
    expect(loginBlockReason('apple', { serverConfigured: true, env: {}, os: 'web' })).toMatch(/Apple/);
  });
});
