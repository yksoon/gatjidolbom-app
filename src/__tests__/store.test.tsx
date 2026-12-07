import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { createRepository, setRepositoryForTest } from '@/data';
import { BannerAdSlot } from '@/components/BannerAdSlot';
import { dateKey } from '@/domain/kst';
import { itemsForDate } from '@/domain/schedule';
import TodayScreen from '@/app/(tabs)/index';
import ContributionScreen from '@/app/(tabs)/contribution';
import SettingsScreen from '@/app/(tabs)/settings';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

let store: ReturnType<typeof memStore>;
async function boot() {
  setRepositoryForTest(new LocalMockRepository(store));
  await act(async () => { await useApp.getState().init(); });
}

beforeEach(async () => {
  store = memStore();
  useApp.setState({ ready: false, space: undefined });
  await boot();
});

describe('데이터 레이어', () => {
  it('환경변수 없으면 LocalMock 으로 폴백', () => {
    expect(createRepository({}).kind).toBe('local-mock');
    expect(createRepository({ EXPO_PUBLIC_SUPABASE_URL: 'http://x.test', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'k' }).kind).toBe('supabase');
  });
  it('시드에 30일 이전 기록이 포함된다', () => {
    const { logs } = useApp.getState();
    const old = logs!.filter((l) => Date.now() - new Date(l.checked_at).getTime() > 31 * 86400000);
    expect(old.length).toBeGreaterThan(20);
  });
  it('원탭 체크인이 로그를 만들고 applied_weight 스냅샷과 영속화가 된다', async () => {
    const key = dateKey(new Date());
    const item = itemsForDate(useApp.getState().schedule!, key).find((i) => i.id === 's-ped')!; // 오늘 단발
    const before = useApp.getState().logs!.length;
    await act(async () => { await useApp.getState().checkIn(item.id, '  잘 다녀왔어요 '); });
    const logs = useApp.getState().logs!;
    expect(logs.length).toBe(before + 1);
    const last = logs.find((l) => l.schedule_item_id === 's-ped' && l.note)!;
    expect(last.note).toBe('잘 다녀왔어요');
    expect(last.applied_weight).toBeGreaterThanOrEqual(1);
    // 새 인스턴스(새로고침 모사)에서도 유지
    await boot();
    expect(useApp.getState().logs!.length).toBe(before + 1);
  });
  it('리액션은 상대방 로그에만, 같은 리액션 재선택 시 해제', async () => {
    const s = useApp.getState();
    const mine = s.logs!.find((l) => l.actor_user_id === s.currentUserId)!;
    const theirs = s.logs!.find((l) => l.actor_user_id !== s.currentUserId && l.reaction === null)!;
    await act(async () => { await useApp.getState().toggleReaction(mine.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === mine.id)!.reaction).toBe(mine.reaction);
    await act(async () => { await useApp.getState().toggleReaction(theirs.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === theirs.id)!.reaction).toBe('heart');
    await act(async () => { await useApp.getState().toggleReaction(theirs.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === theirs.id)!.reaction).toBeNull();
  });
  it('가중치 변경과 플랜 전환이 영속화된다', async () => {
    await act(async () => { await useApp.getState().adjustWeight('feeding', 'night', 0.1); });
    await act(async () => { await useApp.getState().setPlan('paid'); });
    await boot();
    const s = useApp.getState();
    expect(s.weights!.find((w) => w.category === 'feeding' && w.time_slot === 'night')!.weight).toBe(1.6);
    expect(s.space).toMatchObject({ plan_tier: 'paid', ads_removed: true });
  });
});

describe('UI', () => {
  it('오늘 탭: 광고 없음, 체크인 버튼으로 완료 처리', async () => {
    await render(<TodayScreen />);
    expect(screen.queryByTestId('banner-ad-slot')).toBeNull();
    const btn = await screen.findByTestId('checkin-s-ped');
    await act(async () => { await fireEvent.press(btn); });
    await waitFor(() => expect(screen.queryByTestId('checkin-s-ped')).toBeNull());
  });

  it('free ↔ paid 전환 시 배너 노출/제거', async () => {
    await render(<BannerAdSlot />);
    expect(screen.getByTestId('banner-ad-slot')).toBeTruthy();
    await act(async () => { await useApp.getState().setPlan('paid'); });
    expect(screen.queryByTestId('banner-ad-slot')).toBeNull();
    await act(async () => { await useApp.getState().setPlan('free'); });
    expect(screen.getByTestId('banner-ad-slot')).toBeTruthy();
  });

  it('기여도: 고정 문구, free 는 페이월, paid 는 아카이브·리포트 해제', async () => {
    await render(<ContributionScreen />);
    expect(screen.getByText('단순 횟수 비교가 아니라 시간대·카테고리·합의 가중치로 우리의 돌봄 흐름을 살펴봅니다.')).toBeTruthy();
    expect(screen.getByTestId('banner-ad-slot')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-report'));
    expect(screen.getByTestId('paywall-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('paywall-close'));
    await act(async () => { await useApp.getState().setPlan('paid'); });
    expect(screen.queryByTestId('banner-ad-slot')).toBeNull();
    await fireEvent.press(screen.getByTestId('open-report'));
    expect(screen.getByTestId('report-panel')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('period-archive'));
    expect(screen.queryByTestId('paywall-modal')).toBeNull();
  });

  it('설정: 가중치 스테퍼가 값을 바꾸고 개발자 토글이 플랜을 바꾼다', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByTestId('weight-feeding-night-value').props.children.join('')).toBe('×1.5');
    await act(async () => { await fireEvent.press(screen.getByTestId('weight-feeding-night-inc')); });
    await waitFor(() => expect(screen.getByTestId('weight-feeding-night-value').props.children.join('')).toBe('×1.6'));
    expect(screen.getByTestId('plan-label')).toHaveTextContent('무료 플랜(광고 포함)');
    await act(async () => { await fireEvent(screen.getByTestId('plan-toggle'), 'valueChange', true); });
    await waitFor(() => expect(screen.getByTestId('plan-label')).toHaveTextContent('유료 아카이브(광고 제거)'));
  });
});
