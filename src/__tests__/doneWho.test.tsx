import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { doneWho } from '@/domain/checkin';
import { DoneWhoLine } from '@/components/DoneWhoLine';
import { NotificationSettingsCard } from '@/components/NotificationSettingsCard';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import type { CheckinLog, SpaceMember } from '@/domain/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mem = (user_id: string, display_name: string): SpaceMember => ({ id: `m-${user_id}`, space_id: 'sp', user_id, display_name, role: 'parent', push_token: null, joined_at: '' } as SpaceMember);
const members = [mem('u1', '엄마'), mem('u2', '아빠')];
const log = (over: Partial<CheckinLog>): CheckinLog => ({
  id: 'l1', space_id: 'sp', schedule_item_id: 's1', actor_user_id: 'u1', with_user_ids: [], category: 'feeding', time_slot: 'weekday_day',
  checked_at: new Date().toISOString(), note: null, reaction: null, ...over,
});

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

describe('알림 용어', () => {
  it('완료 알림 표기', async () => {
    await act(async () => { useApp.setState({ repoKind: 'supabase' } as never); useAuth.setState({ userId: 'u1' } as never); });
    await render(<NotificationSettingsCard />);
    expect(screen.getByText('완료 알림')).toBeTruthy();
    expect(screen.queryByText('체크인 알림')).toBeNull();
  });
  it('오늘 탭 숫자 토글은 Android 에서도 보인다(라벨은 오늘 탭 숫자)', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RN = require('react-native');
    const orig = RN.Platform.OS;
    RN.Platform.OS = 'android';
    try {
      await act(async () => { useApp.setState({ repoKind: 'supabase' } as never); useAuth.setState({ userId: 'u1' } as never); });
      await render(<NotificationSettingsCard />);
      expect(screen.getByTestId('pref-badge')).toBeTruthy();
      expect(screen.getByText('오늘 탭 숫자 표시')).toBeTruthy();
    } finally {
      RN.Platform.OS = orig;
    }
  });
});
