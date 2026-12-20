import React from 'react';
import { Text } from 'react-native';
import { Screen } from '@/components/ui';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp } from '@/store/useApp';
import { useAdConsent } from '@/store/useAdConsent';
import { createRepository, setRepositoryForTest } from '@/data';
import { BannerAdSlot } from '@/components/BannerAdSlot';
import { dateKey } from '@/domain/kst';
import { itemsForDate } from '@/domain/schedule';
import TodayScreen from '@/app/(tabs)/index';
import CalendarTab from '@/app/(tabs)/calendar';
import ContributionScreen from '@/app/(tabs)/contribution';
import SettingsScreen from '@/app/(tabs)/settings';
import { completeHaptic } from '@/native/haptics';

jest.mock('@/native/haptics', () => ({ refreshHaptic: jest.fn(), completeHaptic: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));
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
  useAdConsent.setState({ canRequestAds: true });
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
    const item = itemsForDate(useApp.getState().schedule!, key).find((i) => i.id === 's-ped')!; // 오늘만(one_off)
    const beforeLogs = useApp.getState().logs!;
    const before = beforeLogs.length;
    const beforeIds = new Set(beforeLogs.map((l) => l.id));
    await act(async () => { await useApp.getState().checkIn(item.id, '  잘 다녀왔어요 '); });
    const logs = useApp.getState().logs!;
    expect(logs.length).toBe(before + 1);
    // 시드 로그(시각에 따라 note 가 있을 수 있음)와 무관하게 이번에 새로 생긴 로그만 검증
    const added = logs.filter((l) => !beforeIds.has(l.id));
    expect(added.length).toBe(1);
    const last = added[0];
    expect(last.schedule_item_id).toBe('s-ped');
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
  it('함께 체크인: with 저장·본인 제외, 참여자 리액션 차단, 빠지기·actor 수정', async () => {
    const s0 = useApp.getState();
    const me = s0.currentUserId!;
    const other = s0.members!.find((m) => m.user_id !== me)!.user_id;
    const ids = new Set(s0.logs!.map((l) => l.id));
    const item = s0.schedule!.find((i) => i.id === 's-ped')!;
    await act(async () => { await useApp.getState().checkIn(item.id, undefined, [other, me, other]); });
    const added = useApp.getState().logs!.find((l) => !ids.has(l.id))!;
    expect(added.with_user_ids).toEqual([other]);
    // actor 는 리액션 불가(기존), 참여자 아닌 사람 로그는 가능
    await act(async () => { await useApp.getState().toggleReaction(added.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.reaction).toBeNull();
    // 상대로 전환하면 참여자라서 리액션 불가
    await act(async () => { await useApp.getState().switchUser(other); });
    await act(async () => { await useApp.getState().toggleReaction(added.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.reaction).toBeNull();
    // actor 가 아닌 사람은 setCheckinWith 무시
    await act(async () => { await useApp.getState().setCheckinWith(added.id, []); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.with_user_ids).toEqual([other]);
    // 본인만 빠지기
    await act(async () => { await useApp.getState().leaveCheckin(added.id); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.with_user_ids).toEqual([]);
    // 빠진 뒤에는 상대 기록이라 리액션 가능
    await act(async () => { await useApp.getState().toggleReaction(added.id, 'heart'); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.reaction).toBe('heart');
    // actor 가 다시 함께한 사람 수정
    await act(async () => { await useApp.getState().switchUser(me); });
    await act(async () => { await useApp.getState().setCheckinWith(added.id, [other]); });
    expect(useApp.getState().logs!.find((l) => l.id === added.id)!.with_user_ids).toEqual([other]);
    await act(async () => { await useApp.getState().quickLog('diaper', [other]); });
    expect(useApp.getState().logs!.filter((l) => !ids.has(l.id)).some((l) => l.note === '기저귀' && l.with_user_ids[0] === other)).toBe(true);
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

/** 시각과 무관하게 오늘 반드시 미완료인 일정(23:59 one_off)을 하나 추가한다. */
async function addPendingToday(time = '23:59', category: 'medicine' | 'feeding' = 'medicine', windowMinutes: number | null = null) {
  await act(async () => {
    await useApp.getState().addSchedule({ title: '테스트 일정', category, schedule_type: 'one_off', scheduled_time: time, scheduled_date: dateKey(new Date()), recurrence_days: null, window_minutes: windowMinutes });
  });
  return useApp.getState().schedule!.find((i) => i.title === '테스트 일정')!.id;
}

describe('UI', () => {
  it('오늘 탭: 배너는 최하단 1개(체크인 버튼 안/옆이 아님), 체크인 버튼으로 완료 처리', async () => {
    const id = await addPendingToday();
    await render(<TodayScreen />);
    expect(screen.getAllByTestId('banner-ad-slot')).toHaveLength(1);
    const btn = await screen.findByTestId(`checkin-${id}`);
    expect(within(btn).queryByTestId('banner-ad-slot')).toBeNull(); // 버튼과 같은 서브트리에 광고 없음
    expect(screen.getByTestId('mock-banner-ad').props.requestOptions).toEqual({});
    await act(async () => { await fireEvent.press(btn); });
    await waitFor(() => expect(screen.queryByTestId(`checkin-${id}`)).toBeNull());
  });

  it('오늘 탭: 창 안의 미완료 일정에만 지금 하면 좋아요가 보인다', async () => {
    const now = new Date();
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    jest.setSystemTime(new Date(`${dateKey(now)}T12:30:00+09:00`));
    try {
      const inId = await addPendingToday('12:00', 'feeding', 120);
      await render(<TodayScreen />);
      expect(await screen.findByTestId(`good-time-${inId}`)).toBeTruthy();
    } finally { jest.useRealTimers(); }
  });
  it('오늘 탭: 정시 일정에는 표시가 없다', async () => {
    const id = await addPendingToday('23:59');
    await render(<TodayScreen />);
    await screen.findByTestId(`checkin-${id}`);
    expect(screen.queryByTestId(`good-time-${id}`)).toBeNull();
  });

  it('free ↔ paid 전환 시 배너 노출/제거', async () => {
    await render(<BannerAdSlot />);
    expect(screen.getByTestId('banner-ad-slot')).toBeTruthy();
    await act(async () => { await useApp.getState().setPlan('paid'); });
    expect(screen.queryByTestId('banner-ad-slot')).toBeNull();
    await act(async () => { await useApp.getState().setPlan('free'); });
    expect(screen.getByTestId('banner-ad-slot')).toBeTruthy();
  });

  it('메인 탭(돌봄 흐름·설정)도 free 에만 배너 1개, paid 는 없음', async () => {
    for (const Tab of [ContributionScreen, SettingsScreen]) {
      const { unmount } = await render(<Tab />);
      expect(screen.getAllByTestId('banner-ad-slot')).toHaveLength(1);
      await act(async () => { await useApp.getState().setPlan('paid'); });
      expect(screen.queryByTestId('banner-ad-slot')).toBeNull();
      await act(async () => { await useApp.getState().setPlan('free'); });
      await unmount();
    }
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
    await fireEvent.press(screen.getByTestId('weights-toggle'));
    await fireEvent.press(screen.getByTestId('detail-weights-toggle'));
    expect(screen.getByTestId('weight-feeding-night-value').props.children.join('')).toBe('×1.5');
    await act(async () => { await fireEvent.press(screen.getByTestId('weight-feeding-night-inc')); });
    await waitFor(() => expect(screen.getByTestId('weight-feeding-night-value').props.children.join('')).toBe('×1.6'));
    expect(screen.getByTestId('plan-label')).toHaveTextContent('무료 플랜(광고 포함)');
    await act(async () => { await fireEvent(screen.getByTestId('plan-toggle'), 'valueChange', true); });
    await waitFor(() => expect(screen.getByTestId('plan-label')).toHaveTextContent('유료 아카이브(광고 제거)'));
  });
});

describe('오늘 탭 새 UX', () => {
  it('미완료 첫 카드에 다음 순서 배지, 체크인 후 완료 섹션으로 이동·되돌리기', async () => {
    const id = await addPendingToday();
    await render(<TodayScreen />);
    expect(await screen.findByTestId('next-card')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId(`checkin-${id}`)); });
    await waitFor(() => expect(screen.queryByTestId(`checkin-${id}`)).toBeNull());
    const done = useApp.getState().logs!.find((l) => l.schedule_item_id === id)!;
    expect(await screen.findByTestId(`log-${done.id}`)).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByTestId(`undo-${done.id}`)); });
    // 확인 전에는 되돌려지지 않는다. 취소하면 그대로, 확인해야 미완료로 돌아간다.
    expect(screen.getByTestId('confirm-dialog')).toBeTruthy();
    expect(useApp.getState().logs!.some((l) => l.id === done.id)).toBe(true);
    await act(async () => { await fireEvent.press(screen.getByTestId('confirm-cancel')); });
    expect(useApp.getState().logs!.some((l) => l.id === done.id)).toBe(true);
    await act(async () => { await fireEvent.press(screen.getByTestId(`undo-${done.id}`)); });
    await act(async () => { await fireEvent.press(screen.getByTestId('confirm-ok')); });
    await waitFor(() => expect(screen.getByTestId(`checkin-${id}`)).toBeTruthy());
  });
  it('빠른 기록 2탭: schedule_item_id null, time_slot·가중치 자동', async () => {
    await render(<TodayScreen />);
    const before = useApp.getState().logs!.length;
    await fireEvent.press(screen.getByTestId('quick-log-open'));
    await act(async () => { await fireEvent.press(await screen.findByTestId('quick-medicine')); });
    await waitFor(() => expect(useApp.getState().logs!.length).toBe(before + 1));
    const log = useApp.getState().logs!.at(-1)!;
    expect(log).toMatchObject({ schedule_item_id: null, category: 'medicine', note: '투약' });
    expect(['weekday_day', 'weekday_evening', 'night', 'weekend']).toContain(log.time_slot);
    expect(log.applied_weight).toBeGreaterThanOrEqual(1.2);
  });
  it('헤더에 가족 이름과 호칭이 반영된다', async () => {
    await act(async () => { await useApp.getState().updateSpaceName('  새싹네  '); await useApp.getState().updateMemberName('user-dad', '아버지'); });
    await render(<TodayScreen />);
    expect(screen.getByTestId('family-name')).toHaveTextContent('새싹네');
    expect(screen.getByText('아버지')).toBeTruthy();
    await boot(); // 영속화
    expect(useApp.getState().space!.name).toBe('새싹네');
  });
});

describe('돌봄 흐름 가중치 링크', () => {
  it('weights-link 존재, 가중치 Card 부재', async () => {
    await render(<ContributionScreen />);
    expect(screen.getByTestId('weights-link')).toBeTruthy();
    expect(screen.queryByText('우리가 함께 정한 가중치')).toBeNull();
  });
});

describe('설정 핵심 가중치', () => {
  it('야간 +0.1 -> 모든 카테고리 night 행 반영, 투약 all 기본 1.2', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('weights-toggle'));
    expect(screen.getByTestId('core-medicine-value')).toHaveTextContent('×1.2');
    await act(async () => { await fireEvent.press(screen.getByTestId('core-night-inc')); });
    await waitFor(() => expect(screen.getByTestId('core-night-value')).toHaveTextContent('×1.6'));
    const w = useApp.getState().weights!;
    expect(w.filter((x) => x.time_slot === 'night').every((x) => x.weight === 1.6)).toBe(true);
    expect(w.find((x) => x.category === 'medicine' && x.time_slot === 'all')!.weight).toBe(1.2);
  });
  it('가족 이름 인라인 편집', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('space-name-edit'));
    await fireEvent.changeText(screen.getByTestId('space-name-input'), '우리집');
    await act(async () => { await fireEvent.press(screen.getByTestId('space-name-save')); });
    await waitFor(() => expect(useApp.getState().space!.name).toBe('우리집'));
  });
});

describe('일정 수정·삭제', () => {
  it('repository update/delete 가 영속화되고 기록은 남는다', async () => {
    const id = await addPendingToday();
    await act(async () => { await useApp.getState().checkIn(id); });
    await act(async () => { await useApp.getState().updateSchedule(id, { scheduled_time: '22:10', title: '수정됨' }); });
    expect(useApp.getState().schedule!.find((i) => i.id === id)).toMatchObject({ scheduled_time: '22:10', title: '수정됨' });
    await act(async () => { await useApp.getState().deleteSchedule(id); });
    await boot();
    expect(useApp.getState().schedule!.find((i) => i.id === id)).toBeUndefined();
    expect(useApp.getState().logs!.some((l) => l.note === null && l.category === 'medicine')).toBe(true);
  });
});

describe('resync single-flight · pullRefresh', () => {
  it('동시 resync 는 같은 Promise 를 재사용한다', async () => {
    const a = useApp.getState().resync();
    const b = useApp.getState().resync();
    expect(a).toBe(b);
    await act(async () => { await a; });
  });
  it('pullRefresh 는 refreshing 을 켰다 끄고, silent resync 는 건드리지 않는다', async () => {
    const p = useApp.getState().pullRefresh();
    expect(useApp.getState().refreshing).toBe(true);
    await act(async () => { await p; });
    expect(useApp.getState().refreshing).toBe(false);
    const r = useApp.getState().resync();
    expect(useApp.getState().refreshing).toBe(false);
    await act(async () => { await r; });
  });
});

describe('Screen onRefresh', () => {
  it('onRefresh 가 있을 때만 ScrollView 에 refreshControl 이 붙는다', async () => {
    type N = { props?: Record<string, unknown>; children?: unknown[] | null } | string;
    const walk = (n: N | N[] | null): boolean => (Array.isArray(n) ? n.some(walk) : !n || typeof n === 'string' ? false : !!n.props?.refreshControl || (n.children ?? []).some((c) => walk(c as N)));
    const has = () => walk(screen.toJSON() as N | N[] | null);
    const a = await render(<Screen onRefresh={jest.fn(async () => {})}><Text>x</Text></Screen>);
    expect(has()).toBe(true);
    await a.unmount();
    await render(<Screen><Text>y</Text></Screen>);
    expect(has()).toBe(false);
  });
  it('오늘·캘린더·돌봄 흐름 탭은 당겨서 새로고침이 연결되고 설정 탭은 아니다', async () => {
    type N = { props?: Record<string, unknown>; children?: unknown[] | null } | string;
    const walk = (n: N | N[] | null): boolean => (Array.isArray(n) ? n.some(walk) : !n || typeof n === 'string' ? false : !!n.props?.refreshControl || (n.children ?? []).some((c) => walk(c as N)));
    const has = (tree: unknown) => walk(tree as N | N[] | null);
    for (const [Tab, expected] of [[TodayScreen, true], [CalendarTab, true], [ContributionScreen, true], [SettingsScreen, false]] as const) {
      const r = await render(<Tab />);
      expect([Tab.name, has(r.toJSON())]).toEqual([Tab.name, expected]);
      await r.unmount();
    }
  });
});

describe('완료 햅틱 + 완료 팝업', () => {
  beforeEach(() => { (completeHaptic as jest.Mock).mockClear(); });
  it('저장 성공 시 done-pulse 표시와 햅틱 1회, 되돌리기에는 없음', async () => {
    const id = await addPendingToday();
    await render(<TodayScreen />);
    expect(screen.queryByTestId('done-pulse')).toBeNull();
    await act(async () => { await fireEvent.press(await screen.findByTestId(`checkin-${id}`)); });
    expect(await screen.findByTestId('done-pulse')).toBeTruthy();
    expect(completeHaptic).toHaveBeenCalledTimes(1);
    const done = useApp.getState().logs!.find((l) => l.schedule_item_id === id)!;
    (completeHaptic as jest.Mock).mockClear();
    await act(async () => { await fireEvent.press(await screen.findByTestId(`undo-${done.id}`)); });
    await act(async () => { await fireEvent.press(screen.getByTestId('confirm-ok')); });
    expect(completeHaptic).not.toHaveBeenCalled();
  });
  it('checkIn 실패(false)면 팝업·햅틱 없음', async () => {
    const id = await addPendingToday();
    useApp.setState({ checkIn: jest.fn(async () => false) });
    await render(<TodayScreen />);
    const btn = await screen.findByTestId(`checkin-${id}`);
    await act(async () => { await fireEvent.press(btn); });
    expect(screen.queryByTestId('done-pulse')).toBeNull();
    expect(completeHaptic).not.toHaveBeenCalled();
  });
});
