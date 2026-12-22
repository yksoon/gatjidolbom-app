import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { setRepositoryForTest } from '@/data';
import SettingsScreen from '@/app/(tabs)/settings';
import { storeReviewUrl } from '@/lib/storeReviewLink';
import ko from '@/i18n/locales/ko.json';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import es from '@/i18n/locales/es.json';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const IOS = 'https://apps.apple.com/app/id6843891942?action=write-review';

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const origOS = Platform.OS;

beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  useApp.setState({ ready: false, space: undefined });
  setRepositoryForTest(new LocalMockRepository(memStore()));
  await act(async () => { await useApp.getState().init(); });
});
afterEach(() => { setOS(origOS); jest.restoreAllMocks(); });

describe('별점 남기기 링크', () => {
  it('URL 은 iOS 만 반환한다', () => {
    expect(storeReviewUrl('ios')).toBe(IOS);
    expect(storeReviewUrl('android')).toBeNull();
    expect(storeReviewUrl('web')).toBeNull();
  });

  it('iOS 에서 노출되고 정확한 URL 을 연다', async () => {
    setOS('ios');
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<SettingsScreen />);
    await act(async () => { fireEvent.press(screen.getByTestId('link-review')); });
    expect(spy).toHaveBeenCalledWith(IOS);
    expect(screen.queryByTestId('review-error')).toBeNull();
  });

  it.each(['android', 'web'])('%s 에서는 숨긴다', async (os) => {
    setOS(os);
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('link-review')).toBeNull();
  });

  it('열기 실패 시 안내를 보이고 다시 누르면 지운다', async () => {
    setOS('ios');
    const spy = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined);
    spy.mockClear();
    await render(<SettingsScreen />);
    await screen.findByTestId('link-review');
    await act(async () => { fireEvent.press(screen.getByTestId('link-review')); });
    expect(await screen.findByTestId('review-error')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('link-review')); });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('review-error')).toBeNull();
  });

  it('4개 언어 키가 있다', () => {
    for (const l of [ko, en, ja, es]) {
      expect((l as any).settings.rateApp).toBeTruthy();
      expect((l as any).settings.rateFailed).toBeTruthy();
    }
  });
});
