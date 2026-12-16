/* eslint-disable @typescript-eslint/no-require-imports, import/first, react-hooks/exhaustive-deps */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

type BannerProps = { onAdLoaded: () => void; onAdFailedToLoad: (e: unknown) => void };
const mockBanners: { mounts: number; renders: number; props: BannerProps | null } = { mounts: 0, renders: 0, props: null };
let mockFocused = true;
let mockShowAds = true;

jest.unmock('@/hooks/useTabFocus');
let mockGate: Promise<void> | null = null;
jest.mock('@/lib/adsInit', () => ({
  ensureAdsReady: () => mockGate ?? Promise.resolve(),
  resetAdsInitForTest: () => undefined,
}));
jest.mock('react-native-google-mobile-ads', () => {
  const React = require('react');
  const mobileAds = () => ({ setRequestConfiguration: () => Promise.resolve(), initialize: () => Promise.resolve([]) });
  const BannerAd = (props: BannerProps) => {
    React.useEffect(() => { mockBanners.mounts += 1; }, []);
    mockBanners.renders += 1;
    mockBanners.props = props;
    return null;
  };
  return { __esModule: true, default: mobileAds, BannerAd, BannerAdSize: { BANNER: 'BANNER' }, MaxAdContentRating: { G: 'G' } };
});
jest.mock('expo-router', () => {
  const React = require('react');
  return { useFocusEffect: (cb: () => void | (() => void)) => { React.useEffect(() => (mockFocused ? cb() : undefined), []); } };
});
jest.mock('@/store/selectors', () => ({ usePlan: () => ({ showAds: mockShowAds }) }));

import { BannerAdSlot } from '@/components/BannerAdSlot.native';
import { useAdConsent } from '@/store/useAdConsent';
import { useAdStatus } from '@/store/useAdStatus';

let appStateCb: ((s: string) => void) | null = null;
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); };
const advance = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); await flush(); };
const fail = async () => { await act(async () => { mockBanners.props!.onAdFailedToLoad({ code: 3 }); }); };

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockBanners.mounts = 0; mockBanners.renders = 0; mockBanners.props = null;
  useAdConsent.setState({ canRequestAds: true });
  mockGate = null; mockFocused = true; mockShowAds = true; appStateCb = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
    appStateCb = cb; return { remove: jest.fn() };
  }) as never);
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('BannerAdSlot (native)', () => {
  it('ready 전에는 BannerAd 미마운트, 이후 마운트', async () => {
    let open!: () => void;
    mockGate = new Promise<void>((r) => { open = r; });
    await render(<BannerAdSlot />);
    await flush();
    expect(mockBanners.mounts).toBe(0);
    open();
    await flush();
    expect(mockBanners.mounts).toBe(1);
  });

  it('canRequestAds=false 면 광고 요청 0(BannerAd 미마운트·슬롯 높이 0), true 가 되면 마운트', async () => {
    useAdConsent.setState({ canRequestAds: false });
    const before = useAdStatus.getState().requests;
    const r = await render(<BannerAdSlot />);
    await flush();
    expect(mockBanners.mounts).toBe(0);
    expect(useAdStatus.getState().requests).toBe(before);
    expect(r.getByTestId('banner-ad-slot').props.style).toBeTruthy();
    await act(async () => { useAdConsent.setState({ canRequestAds: true }); });
    await flush();
    expect(mockBanners.mounts).toBe(1);
  });

  it('paid(showAds=false)면 null', async () => {
    mockShowAds = false;
    const r = await render(<BannerAdSlot />);
    await flush();
    expect(r.queryByTestId('banner-ad-slot')).toBeNull();
    expect(mockBanners.mounts).toBe(0);
  });

  it('실패 후 30s 뒤 BannerAd 재마운트, 5회 초과 시 중단', async () => {
    await render(<BannerAdSlot />);
    await flush();
    const delays = [30000, 60000, 120000, 240000, 300000];
    for (let i = 0; i < 5; i++) {
      await fail();
      await advance(delays[i] - 1);
      expect(mockBanners.mounts).toBe(i + 1);
      await advance(1);
      expect(mockBanners.mounts).toBe(i + 2);
    }
    await fail();
    await advance(600000);
    expect(mockBanners.mounts).toBe(6);
  });

  it('성공 후에는 실패해도 재마운트하지 않는다', async () => {
    await render(<BannerAdSlot />);
    await flush();
    await fail(); await advance(30000);
    await fail(); await advance(60000);
    expect(mockBanners.mounts).toBe(3);
    await act(async () => { mockBanners.props!.onAdLoaded(); });
    await fail(); // 로드된 뒤의 실패는 갱신 실패 -> 재시도 없음
    await advance(30000);
    expect(mockBanners.mounts).toBe(3);
  });

  it('비포커스/백그라운드에서는 타이머 미동작, 복귀 시 재개', async () => {
    mockFocused = false;
    await render(<BannerAdSlot />);
    await flush();
    await fail();
    await advance(600000);
    expect(mockBanners.mounts).toBe(1);

    mockFocused = true;
    const r2 = await render(<BannerAdSlot />);
    await flush();
    const before = mockBanners.mounts;
    await fail();
    await act(async () => { appStateCb!('background'); });
    await advance(600000);
    expect(mockBanners.mounts).toBe(before);
    await act(async () => { appStateCb!('active'); });
    await advance(30000);
    expect(mockBanners.mounts).toBe(before + 1);
    await r2.unmount();
  });

  it('부모 리렌더로 BannerAd 렌더 횟수가 늘지 않는다', async () => {
    const r = await render(<BannerAdSlot />);
    await flush();
    await act(async () => { mockBanners.props!.onAdLoaded(); });
    const renders = mockBanners.renders;
    await r.rerender(<BannerAdSlot />);
    await r.rerender(<BannerAdSlot />);
    expect(mockBanners.renders).toBe(renders);
  });

  it('탭 전환(포커스 변화)만으로는 재요청하지 않고, 30분 이상 백그라운드 복귀 시 1회 리로드', async () => {
    await render(<BannerAdSlot />);
    await flush();
    await act(async () => { mockBanners.props!.onAdLoaded(); });
    const requests = useAdStatus.getState().requests;
    expect(mockBanners.mounts).toBe(1);

    const now = Date.now();
    const spy = jest.spyOn(Date, 'now');
    spy.mockReturnValue(now);
    await act(async () => { appStateCb!('background'); });
    spy.mockReturnValue(now + 31 * 60000);
    await act(async () => { appStateCb!('active'); });
    await advance(1);
    expect(mockBanners.mounts).toBe(2);
    expect(useAdStatus.getState().requests).toBe(requests + 1);
  });

  it('로드 후 갱신 실패: 슬롯 유지·재시도 없음·갱신 실패만 기록', async () => {
    const r = await render(<BannerAdSlot />);
    await flush();
    await act(async () => { mockBanners.props!.onAdLoaded(); });
    const before = useAdStatus.getState();
    await fail();
    await advance(600000);
    expect(mockBanners.mounts).toBe(1);
    const style = JSON.stringify(r.getByTestId('banner-ad-slot').props.style);
    expect(style).not.toContain('"height":0');
    const st = useAdStatus.getState();
    expect(st.refreshFailures).toBe(before.refreshFailures + 1);
    expect(st.failures).toBe(before.failures);
    expect(st.lastWasOk).toBe(true);
  });

  it('최초 로드 실패: 슬롯 접힘·백오프 재시도', async () => {
    const r = await render(<BannerAdSlot />);
    await flush();
    await fail();
    expect(JSON.stringify(r.getByTestId('banner-ad-slot').props.style)).toContain('"height":0');
    await advance(30000);
    expect(mockBanners.mounts).toBe(2);
  });
});
