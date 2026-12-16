/* eslint-disable import/first */
const mockGather = jest.fn();
const mockRead = jest.fn();
jest.mock('@/native/adsConsent', () => ({
  gatherConsent: () => mockGather(),
  readConsent: () => mockRead(),
  showPrivacyOptions: jest.fn(),
}));

import { CONSENT_TIMEOUT_MS, useAdConsent } from '@/store/useAdConsent';

const NONE = { canRequestAds: false, status: 'UNKNOWN', privacyOptionsRequired: false };
const reset = () => useAdConsent.setState({ phase: 'idle', canRequestAds: false, consentStatus: 'UNKNOWN', privacyOptionsRequired: false });

beforeEach(() => { jest.useFakeTimers(); mockGather.mockReset(); mockRead.mockReset(); mockRead.mockResolvedValue(NONE); reset(); });
afterEach(() => { jest.useRealTimers(); });

describe('useAdConsent', () => {
  it('gather 성공: canRequestAds·옵션 필요 여부 반영', async () => {
    mockGather.mockResolvedValue({ canRequestAds: true, status: 'OBTAINED', privacyOptionsRequired: true });
    await useAdConsent.getState().gather();
    const s = useAdConsent.getState();
    expect(s.phase).toBe('done');
    expect(s.canRequestAds).toBe(true);
    expect(s.privacyOptionsRequired).toBe(true);
  });

  it('동의 전(REQUIRED)에는 canRequestAds=false', async () => {
    mockGather.mockResolvedValue({ canRequestAds: false, status: 'REQUIRED', privacyOptionsRequired: false });
    await useAdConsent.getState().gather();
    expect(useAdConsent.getState().canRequestAds).toBe(false);
  });

  it('오류여도 reject 없이 끝나고 광고 요청 없음', async () => {
    mockGather.mockRejectedValue(new Error('x'));
    await expect(useAdConsent.getState().gather()).resolves.toBeUndefined();
    expect(useAdConsent.getState().phase).toBe('done');
    expect(useAdConsent.getState().canRequestAds).toBe(false);
  });

  it('8초 타임아웃이어도 끝나고(부팅 진행), 늦게 온 결과는 반영', async () => {
    let late!: (v: unknown) => void;
    mockGather.mockReturnValue(new Promise((r) => { late = r; }));
    const p = useAdConsent.getState().gather();
    await jest.advanceTimersByTimeAsync(CONSENT_TIMEOUT_MS + 1);
    await p;
    expect(useAdConsent.getState().phase).toBe('done');
    expect(useAdConsent.getState().canRequestAds).toBe(false);
    late({ canRequestAds: true, status: 'OBTAINED', privacyOptionsRequired: false });
    await jest.advanceTimersByTimeAsync(0);
    expect(useAdConsent.getState().canRequestAds).toBe(true);
  });
});
