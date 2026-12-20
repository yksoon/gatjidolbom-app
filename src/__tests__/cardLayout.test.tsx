import React from 'react';
import { render, screen, within } from '@testing-library/react-native';
import { CheckinCard } from '@/components/CheckinCard';
import { ScheduleRow } from '@/components/ScheduleRow';
import type { ScheduleItem, SpaceMember } from '@/domain/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const item = { id: 's1', space_id: 'sp', title: '저녁 수유', category: 'feeding', schedule_type: 'recurring', scheduled_time: '20:30', scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '' } as ScheduleItem;
const members = [{ user_id: 'u1' }, { user_id: 'u2' }] as unknown as SpaceMember[];

describe('카드 라벨 레이아웃', () => {
  it.each([
    ['일반', {}],
    ['isNext', { isNext: true }],
    ['isNext+inWindow', { isNext: true, inWindow: true }],
  ])('CheckinCard %s: 메타 행 1개, 배지는 메타 행 밖', async (_n, props) => {
    await render(<CheckinCard item={item} onCheck={jest.fn()} members={members} currentUserId="u1" {...props} />);
    const metas = screen.getAllByTestId('card-meta-row');
    expect(metas).toHaveLength(1);
    expect(screen.getByTestId('with-toggle-s1')).toBeTruthy();
    if ('isNext' in props) {
      expect(screen.getByTestId('next-card')).toBeTruthy();
      expect(within(metas[0]).queryByText('다음 차례')).toBeNull();
    }
    if ('inWindow' in props) {
      const good = screen.getByTestId('good-time-s1');
      expect(within(metas[0]).queryByTestId('good-time-s1')).toBeNull();
      expect(good).toBeTruthy();
    }
  });

  it('inWindow 이면서 isNext 아님: good-time 배지가 메타 행 밖에 있다', async () => {
    await render(<CheckinCard item={item} onCheck={jest.fn()} inWindow />);
    expect(screen.getAllByTestId('card-meta-row')).toHaveLength(1);
    expect(within(screen.getByTestId('card-meta-row')).queryByTestId('good-time-s1')).toBeNull();
    expect(screen.getByTestId('good-time-s1')).toBeTruthy();
  });

  it('ScheduleRow 도 CardMetaRow 를 쓴다', async () => {
    await render(<ScheduleRow item={item} onEdit={jest.fn()} onToggle={jest.fn()} />);
    expect(screen.getAllByTestId('card-meta-row')).toHaveLength(1);
  });
});
