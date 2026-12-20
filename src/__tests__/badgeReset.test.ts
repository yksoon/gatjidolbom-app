import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { badgeCount } from '@/domain/badge';
import { dateKey, makeKst, nextKstMidnight } from '@/domain/kst';
import type { ScheduleItem } from '@/domain/types';
import { cancelBadgeReset, clearAppBadge, dismissStaleNotifications, scheduleBadgeReset, scheduleBadgeSteps, setAppBadge } from '@/native/badge.native';
import { handleNotification } from '@/native/push.native';

const N = Notifications as unknown as Record<string, jest.Mock>;
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
const granted = (over: object = {}) => N.getPermissionsAsync.mockResolvedValue({ granted: true, status: 'granted', canAskAgain: true, ...over });

describe('nextKstMidnight', () => {
  it('KST 23:59:59 -> 다음날 00:00', () => {
    expect(nextKstMidnight(new Date(makeKst(2026, 12, 7, 23, 59).getTime() + 59_000)).getTime()).toBe(makeKst(2026, 12, 8).getTime());
  });
  it('정확히 00:00:00 -> 그 다음 자정', () => {
    expect(nextKstMidnight(makeKst(2026, 12, 8)).getTime()).toBe(makeKst(2026, 12, 9).getTime());
  });
  it('UTC 15:00 경계', () => {
    expect(nextKstMidnight(new Date('2026-12-07T14:59:59Z')).toISOString()).toBe('2026-12-07T15:00:00.000Z');
    expect(nextKstMidnight(new Date('2026-12-07T15:00:00Z')).toISOString()).toBe('2026-12-08T15:00:00.000Z');
  });
});

describe('badge.native', () => {
  const orig = Platform.OS;
  beforeEach(() => {
    jest.clearAllMocks();
    setOS('ios');
    granted();
  });
  afterAll(() => setOS(orig));

  it('n>0: 고정 id·badge 0·DATE 트리거 예약', async () => {
    await scheduleBadgeReset(3);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('badge-reset-midnight');
    const arg = N.scheduleNotificationAsync.mock.calls[0][0];
    expect(arg.identifier).toBe('badge-reset-midnight');
    expect(arg.content.badge).toBe(0);
    expect(arg.content.title).toBeUndefined();
    expect(arg.trigger.type).toBe('date');
    expect(arg.trigger.date.getTime()).toBeGreaterThan(Date.now());
  });
  it('n=0: 취소만', async () => {
    await scheduleBadgeReset(0);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it('Android·권한 없음·allowsBadge false 는 예약 안 함', async () => {
    setOS('android');
    await scheduleBadgeReset(3);
    setOS('ios');
    N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied' });
    await scheduleBadgeReset(3);
    granted({ ios: { allowsBadge: false } });
    await scheduleBadgeReset(3);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it('같은 값 두 번 force 해도 둘 다 적용', async () => {
    await setAppBadge(2);
    await setAppBadge(2);
    expect(N.setBadgeCountAsync).toHaveBeenCalledTimes(2);
  });
  it('clearAppBadge 는 0 + 예약 취소', async () => {
    await clearAppBadge();
    expect(N.setBadgeCountAsync).toHaveBeenCalledWith(0);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('badge-reset-midnight');
    await expect(cancelBadgeReset()).resolves.toBeUndefined();
  });
});

describe('getCount 날짜 기준', () => {
  const it1: ScheduleItem = {
    id: 'a', space_id: 's', title: 'a', category: 'feeding', schedule_type: 'recurring', scheduled_time: '09:00',
    scheduled_date: null, recurrence_days: [2], is_active: true, created_at: '',
  };
  it('어제 키면 0, dateKey(now) 면 오늘 수', () => {
    const now = new Date('2026-12-07T16:00:00Z'); // KST 12-08 화
    expect(dateKey(now)).toBe('2026-12-08');
    expect(badgeCount([it1], [], '2026-12-07', '23:59')).toBe(0);
    expect(badgeCount([it1], [], dateKey(now), '23:59')).toBe(1);
  });
});

describe('scheduleBadgeSteps', () => {
  const orig = Platform.OS;
  beforeEach(() => {
    jest.clearAllMocks();
    setOS('ios');
    granted();
    jest.useFakeTimers().setSystemTime(makeKst(2026, 12, 7, 9, 0));
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setOS(orig));

  it('기존 단계 취소 후 단계별 badge 값·id·DATE 트리거 예약', async () => {
    await scheduleBadgeSteps([{ at: '12:00', count: 2 }, { at: '18:00', count: 3 }]);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('badge-step-0');
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('badge-step-19');
    const calls = N.scheduleNotificationAsync.mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.identifier)).toEqual(['badge-step-0', 'badge-step-1']);
    expect(calls.map((c) => c.content.badge)).toEqual([2, 3]);
    expect(calls[0].content.title).toBeUndefined();
    expect(calls[0].content.data.type).toBe('badge_step');
    expect(calls[0].trigger.date.getTime()).toBe(makeKst(2026, 12, 7, 12, 0).getTime());
  });
  it('Android·권한 없음·allowsBadge false 는 예약 안 함', async () => {
    setOS('android');
    await scheduleBadgeSteps([{ at: '12:00', count: 2 }]);
    setOS('ios');
    N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'denied' });
    await scheduleBadgeSteps([{ at: '12:00', count: 2 }]);
    granted({ ios: { allowsBadge: false } });
    await scheduleBadgeSteps([{ at: '12:00', count: 2 }]);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it('API 실패는 삼킨다', async () => {
    N.scheduleNotificationAsync.mockRejectedValueOnce(new Error('x'));
    await expect(scheduleBadgeSteps([{ at: '12:00', count: 2 }])).resolves.toBeUndefined();
  });
  it('clearAppBadge 는 단계 예약도 취소', async () => {
    await clearAppBadge();
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('badge-step-3');
  });
});

describe('dismissStaleNotifications', () => {
  const pres = (identifier: string, data: object) => ({ request: { identifier, content: { data } } });
  it('완료·지난 날짜 일정, 체크인만 치운다', async () => {
    N.getPresentedNotificationsAsync.mockResolvedValueOnce([
      pres('1', { type: 'schedule', itemId: 'a', occurrenceDate: '2026-12-07' }),
      pres('2', { type: 'schedule', itemId: 'b', occurrenceDate: '2026-12-07' }),
      pres('3', { type: 'schedule', itemId: 'c', occurrenceDate: '2026-12-06' }),
      pres('4', { type: 'checkin', checkinId: 'x' }),
      pres('5', { type: 'other' }),
    ]);
    await dismissStaleNotifications(['a'], '2026-12-07');
    expect(N.dismissNotificationAsync.mock.calls.map((c) => c[0])).toEqual(['1', '3', '4']);
  });
  it('실패는 삼킨다', async () => {
    N.getPresentedNotificationsAsync.mockRejectedValueOnce(new Error('x'));
    await expect(dismissStaleNotifications([], '2026-12-07')).resolves.toBeUndefined();
  });
});

describe('handleNotification', () => {
  const mk = (data: object) => ({ request: { content: { data } } }) as never;
  it('badge_reset 은 모두 false', async () => {
    expect(await handleNotification(mk({ type: 'badge_reset' }))).toEqual({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false });
  });
  it('badge_step 도 모두 false', async () => {
    expect(await handleNotification(mk({ type: 'badge_step' }))).toEqual({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false });
  });
  it('그 외는 기존 동작', async () => {
    expect(await handleNotification(mk({}))).toEqual({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false });
  });
});
