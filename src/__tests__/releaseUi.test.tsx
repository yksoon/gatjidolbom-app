import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { setRepositoryForTest } from '@/data';
import ContributionScreen from '@/app/(tabs)/contribution';
import SettingsScreen from '@/app/(tabs)/settings';

// 출시 빌드(결제 없음): 유료 유도 UI 숨김
jest.mock('@/config/features', () => ({ DEV_TOOLS_ENABLED: false, PAID_UPSELL_VISIBLE: false }));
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
  useApp.setState({ ready: false, space: undefined });
  setRepositoryForTest(new LocalMockRepository(memStore()));
  await act(async () => { await useApp.getState().init(); });
});

describe('출시 빌드 유료 유도 UI 숨김', () => {
  it('free: 돌봄 흐름에 잠금 칩·더 깊이 돌아보기·안내 시트가 없고 무료 섹션은 그대로', async () => {
    await render(<ContributionScreen />);
    expect(screen.queryByTestId('period-archive')).toBeNull();
    expect(screen.queryByTestId('open-trend')).toBeNull();
    expect(screen.queryByTestId('open-report')).toBeNull();
    expect(screen.queryByTestId('paywall-modal')).toBeNull();
    expect(screen.getByTestId('period-recent')).toBeTruthy();
    expect(screen.getByTestId('contribution-banner')).toBeTruthy();
  });

  it('free: 설정에 돌봄 도우미 유료 유도·개발자 카드가 없다', async () => {
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('add-caregiver')).toBeNull();
    expect(screen.queryByTestId('plan-toggle')).toBeNull();
    expect(screen.queryByTestId('premium-card')).toBeNull();
    expect(screen.queryByText(/유료 아카이브에서 제공/)).toBeNull();
  });

  it('설정에 채널·런타임·광고 상태 줄이 없고 버전 줄은 있다', async () => {
    await render(<SettingsScreen />);
    expect(screen.queryByText(/채널/)).toBeNull();
    expect(screen.queryByText(/광고:/)).toBeNull();
    expect(screen.getByTestId('app-version')).toBeTruthy();
  });

  it('paid(이미 해제된 플랜)는 기능을 그대로 쓴다', async () => {
    await act(async () => { await useApp.getState().setPlan('paid'); });
    await render(<ContributionScreen />);
    expect(screen.getByTestId('period-archive')).toBeTruthy();
    expect(screen.getByTestId('open-report')).toBeTruthy();
  });
});
