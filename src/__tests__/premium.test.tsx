import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { useIap } from '@/store/useIap';
import { setRepositoryForTest } from '@/data';
import { PremiumCard } from '@/components/PremiumCard';

const mockInvoke = jest.fn();
const mockBuy = jest.fn();
const mockRestore = jest.fn();
const mockLoad = jest.fn();
jest.mock('@/lib/supabase', () => ({ getSupabase: () => ({ functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } }), isSupabaseConfigured: () => true }));
jest.mock('@/native/iap', () => ({
  PREMIUM_PRODUCT_ID: 'com.yksoon.gatjidolbom.premium_lifetime',
  iapSupported: true,
  loadProduct: (...a: unknown[]) => mockLoad(...a),
  buyPremium: (...a: unknown[]) => mockBuy(...a),
  restorePremium: (...a: unknown[]) => mockRestore(...a),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockLoad.mockResolvedValue({ id: 'com.yksoon.gatjidolbom.premium_lifetime', title: '프리미엄', displayPrice: '₩2,000' });
  mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });
  useIap.setState({ product: null, busy: false, message: null, loadingProduct: false });
  useApp.setState({ ready: false, space: undefined });
  setRepositoryForTest(new LocalMockRepository(memStore()));
  await act(async () => { await useApp.getState().init(); });
});

describe('프리미엄 카드(StoreKit)', () => {
  it('가격은 StoreKit 에서 받은 값을 보여 주고 구매·복원 버튼이 있다', async () => {
    await render(<PremiumCard />);
    expect(await screen.findByText(/₩2,000/)).toBeTruthy();
    expect(screen.getByTestId('iap-restore')).toBeTruthy();
  });

  it('구매 성공: 서버 검증 -> finish -> 플랜 새로고침', async () => {
    const finish = jest.fn().mockResolvedValue(undefined);
    mockBuy.mockResolvedValue({ status: 'purchased', jws: 'a.b.c', finish });
    await render(<PremiumCard />);
    await fireEvent.press(await screen.findByTestId('iap-buy'));
    await act(async () => {});
    expect(mockInvoke).toHaveBeenCalledWith('iap-verify', { body: { jws: 'a.b.c' } });
    expect(finish).toHaveBeenCalled();
    expect(await screen.findByText(/프리미엄이 적용됐어요/)).toBeTruthy();
  });

  it('구매 취소: 서버를 부르지 않고 안내만 한다', async () => {
    mockBuy.mockResolvedValue({ status: 'cancelled' });
    await render(<PremiumCard />);
    await fireEvent.press(await screen.findByTestId('iap-buy'));
    await act(async () => {});
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(await screen.findByText(/취소/)).toBeTruthy();
  });

  it('서버 검증 실패 시 finish 하지 않고 오류를 안내한다', async () => {
    const finish = jest.fn();
    mockBuy.mockResolvedValue({ status: 'purchased', jws: 'x', finish });
    mockInvoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ message: '검증 실패 메시지' }) } } });
    await render(<PremiumCard />);
    await fireEvent.press(await screen.findByTestId('iap-buy'));
    await act(async () => {});
    expect(finish).not.toHaveBeenCalled();
    expect(await screen.findByText('검증 실패 메시지')).toBeTruthy();
  });

  it('결제 오류는 메시지로 보여 준다', async () => {
    mockBuy.mockRejectedValue(new Error('네트워크 오류'));
    await render(<PremiumCard />);
    await fireEvent.press(await screen.findByTestId('iap-buy'));
    await act(async () => {});
    expect(await screen.findByText('네트워크 오류')).toBeTruthy();
  });

  it('구매 복원: 내역이 없으면 안내, 있으면 서버 검증', async () => {
    mockRestore.mockResolvedValueOnce([]);
    await render(<PremiumCard />);
    await fireEvent.press(await screen.findByTestId('iap-restore'));
    await act(async () => {});
    expect(await screen.findByText(/복원할 구매 내역이 없어요/)).toBeTruthy();
    const finish = jest.fn().mockResolvedValue(undefined);
    mockRestore.mockResolvedValueOnce([{ jws: 'r.r.r', finish }]);
    await fireEvent.press(screen.getByTestId('iap-restore'));
    await act(async () => {});
    expect(mockInvoke).toHaveBeenCalledWith('iap-verify', { body: { jws: 'r.r.r' } });
    expect(finish).toHaveBeenCalled();
    expect(await screen.findByText(/복원했어요/)).toBeTruthy();
  });

  it('이미 paid 면 이용 중 표시만 한다', async () => {
    await act(async () => { await useApp.getState().setPlan('paid'); });
    await render(<PremiumCard />);
    expect(screen.getByText('이용 중')).toBeTruthy();
    expect(screen.queryByTestId('iap-buy')).toBeNull();
  });
});

describe('PAID_UPSELL_VISIBLE 플래그', () => {
  const load = (os: string, dev: boolean) => {
    let v = false;
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({ Platform: { OS: os } }));
      (global as { __DEV__?: boolean }).__DEV__ = dev;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      v = require('@/config/features').PAID_UPSELL_VISIBLE;
    });
    return v;
  };
  afterAll(() => { (global as { __DEV__?: boolean }).__DEV__ = true; jest.dontMock('react-native'); });
  it('1.0.0 출시 빌드(IAP_RELEASE_ENABLED=false)에서는 모든 플랫폼에서 꺼진다', () => {
    expect(load('ios', false)).toBe(false);
    expect(load('web', false)).toBe(false);
    expect(load('android', false)).toBe(false);
  });
  it('개발 모드에서는 켜진다', () => {
    expect(load('ios', true)).toBe(true);
  });
});
