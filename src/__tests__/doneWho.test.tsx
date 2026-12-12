import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { doneWho } from '@/domain/checkin';
import { DoneWhoLine } from '@/components/DoneWhoLine';
import { MonthGrid } from '@/components/MonthGrid';
import { NotificationSettingsCard } from '@/components/NotificationSettingsCard';
import CalendarScreen from '@/app/(tabs)/calendar';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { dateKey } from '@/domain/kst';
import type { CheckinLog, ScheduleItem, SpaceMember } from '@/domain/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mem = (user_id: string, display_name: string): SpaceMember => ({ id: `m-${user_id}`, space_id: 'sp', user_id, display_name, role: 'parent', push_token: null, joined_at: '' } as SpaceMember);
const members = [mem('u1', '엄마'), mem('u2', '아빠')];
const log = (over: Partial<CheckinLog>): CheckinLog => ({
  id: 'l1', space_id: 'sp', schedule_item_id: 's1', actor_user_id: 'u1', with_user_ids: [], category: 'feeding', time_slot: 'weekday_day',
  checked_at: new Date().toISOString(), note: null, reaction: null, applied_weight: 1, ...over,
});
const item = { id: 's1', space_id: 'sp', title: '수유', category: 'feeding', schedule_type: 'recurring', scheduled_time: '09:00', scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '' } as ScheduleItem;

describe('doneWho', () => {
  it('혼자', () => expect(doneWho(log({}), members)).toMatchObject({ together: false, who: '엄마', actorName: '엄마' }));
  it('함께', () => expect(doneWho(log({ with_user_ids: ['u2'] }), members)).toMatchObject({ together: true, who: '엄마·아빠 함께' }));
  it('탈퇴 id 는 제외', () => expect(doneWho(log({ with_user_ids: ['gone'] }), members)).toMatchObject({ together: false, who: '엄마' }));
  it('이름을 모르면 가족', () => expect(doneWho(log({ actor_user_id: 'x' }), members).who).toBe('가족'));
  it('with_user_ids undefined 도 안전', () => expect(doneWho({ actor_user_id: 'u1', with_user_ids: undefined as never }, []).who).toBe('가족'));
});

describe('DoneWhoLine', () => {
  it('함께면 "엄마·아빠 함께 · HH:MM 완료"', async () => {
    await render(<DoneWhoLine log={log({ with_user_ids: ['u2'] })} members={members} />);
    expect(screen.getByText(/^엄마·아빠 함께 · \d\d:\d\d 완료$/)).toBeTruthy();
  });
});

describe('DoneWhoLine numberOfLines', () => {
  const long = log({ note: '아주 긴 메모 '.repeat(30) });
  it('기본은 줄 제한 없음 (DoneCard)', async () => {
    await render(<DoneWhoLine log={long} members={members} suffix={` · “${long.note}”`} />);
    expect(screen.getByText(/완료/).props.numberOfLines).toBeUndefined();
  });
  it('numberOfLines 를 넘기면 적용 (캘린더)', async () => {
    await render(<DoneWhoLine log={long} members={members} numberOfLines={2} />);
    expect(screen.getByText(/완료/).props.numberOfLines).toBe(2);
  });
});

describe('MonthGrid 함께 점', () => {
  it('togetherDays 날짜에만 month-together 점', async () => {
    await render(<MonthGrid selected="2026-12-10" todayKey="2026-12-10" schedule={[]} onSelect={jest.fn()} togetherDays={new Set(['2026-12-05'])} />);
    expect(screen.getByTestId('month-together-2026-12-05')).toBeTruthy();
    expect(screen.queryByTestId('month-together-2026-12-06')).toBeNull();
  });
});

describe('캘린더 함께 완료 표시', () => {
  const today = dateKey(new Date());
  const setup = (logs: CheckinLog[]) => act(async () => { useApp.setState({ schedule: [item], members, logs, currentUserId: 'u1' } as never); });
  it('함께 기록이 있는 날: 문구와 주간 점 노출', async () => {
    await setup([log({ with_user_ids: ['u2'] })]);
    await render(<CalendarScreen />);
    expect(screen.getByText(/엄마·아빠 함께 · \d\d:\d\d 완료/)).toBeTruthy();
    expect(screen.getByTestId(`week-together-${today}`)).toBeTruthy();
  });
  it('기록이 없으면 미노출', async () => {
    await setup([]);
    await render(<CalendarScreen />);
    expect(screen.queryByText(/완료$/)).toBeNull();
    expect(screen.queryByTestId(`week-together-${today}`)).toBeNull();
  });
  it('빠른 기록은 별도 카드, 혼자 기록은 점 없음', async () => {
    await setup([log({ id: 'q1', schedule_item_id: null, note: '기저귀' })]);
    await render(<CalendarScreen />);
    expect(screen.getByText('따로 기록한 돌봄')).toBeTruthy();
    expect(screen.getByText('기저귀')).toBeTruthy();
    expect(screen.queryByTestId(`week-together-${today}`)).toBeNull();
  });
});

describe('알림 용어', () => {
  it('완료 알림 표기', async () => {
    await act(async () => { useApp.setState({ repoKind: 'supabase' } as never); useAuth.setState({ userId: 'u1' } as never); });
    await render(<NotificationSettingsCard />);
    expect(screen.getByText('완료 알림')).toBeTruthy();
    expect(screen.queryByText('체크인 알림')).toBeNull();
  });
});
