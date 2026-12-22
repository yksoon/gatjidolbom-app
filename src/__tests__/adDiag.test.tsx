import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { setRepositoryForTest } from '@/data';
import SettingsScreen from '@/app/(tabs)/settings';
import { useAdStatus } from '@/store/useAdStatus';
import { buildAdDiagLines, EMPTY_AD_STATUS } from '@/utils/adStatus';

jest.mock('@/config/features', () => ({ DEV_TOOLS_ENABLED: false, PAID_UPSELL_VISIBLE: false, STORE_REVIEW_PLATFORMS: ['ios'] }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  useApp.setState({ ready: false, space: undefined });
  setRepositoryForTest(new LocalMockRepository(memStore()));
  await act(async () => { await useApp.getState().init(); });
});

describe('숨은 광고 진단', () => {
  it('평소엔 보이지 않고 앱 버전을 길게 누르면 오류 코드와 함께 표시된다', async () => {
    useAdStatus.getState().recordFailed({ code: 'googleMobileAds/no-fill', message: 'no ad' });
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('ad-diag-modal')).toBeNull();
    await act(async () => { fireEvent(screen.getByTestId('app-version-press'), 'longPress'); });
    expect(screen.getByTestId('ad-diag-modal')).toBeTruthy();
    expect(screen.getByText('오류 코드: googleMobileAds/no-fill')).toBeTruthy();
    expect(screen.getByTestId('ad-diag-copy')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('ad-diag-close')); });
    expect(screen.queryByTestId('ad-diag-modal')).toBeNull();
  });

  it('진단 줄은 광고 단위 ID 없이 필요한 항목을 담는다', () => {
    const lines = buildAdDiagLines({ showAds: true, initState: 'timeout', status: { ...EMPTY_AD_STATUS, loads: 1, failures: 2 }, retryCount: 3, maxRetries: 5, platform: 'ios', appVersion: 'v1', runtime: 'r', updateId: 'u' });
    const t = lines.join('\n');
    expect(t).toContain('타임아웃');
    expect(t).toContain('성공 1회 · 실패 2회');
    expect(t).toContain('재시도: 3/5');
    expect(t).not.toMatch(/ca-app-pub/);
  });
});
