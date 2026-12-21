import React from 'react';
import { StyleSheet } from 'react-native';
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
    ['isNext+inWindow', { isNext: true, status: 'now' as const }],
  ])('CheckinCard %s: 메타 행 1개, 배지는 메타 행 밖', async (_n, props) => {
    await render(<CheckinCard item={item} onCheck={jest.fn()} members={members} currentUserId="u1" {...props} />);
    const metas = screen.getAllByTestId('card-meta-row');
    expect(metas).toHaveLength(1);
    expect(screen.getByTestId('with-toggle-s1')).toBeTruthy();
    if ('isNext' in props) {
      expect(screen.getByTestId('next-card')).toBeTruthy();
      expect(within(metas[0]).queryByText('다음 차례')).toBeNull();
    }
    if ('status' in props) {
      const good = screen.getByTestId('good-time-s1');
      expect(within(metas[0]).queryByTestId('good-time-s1')).toBeNull();
      expect(good).toBeTruthy();
    }
  });

  it('status now 이면서 isNext 아님: good-time 배지가 메타 행 밖에 있다', async () => {
    await render(<CheckinCard item={item} onCheck={jest.fn()} status="now" />);
    expect(screen.getAllByTestId('card-meta-row')).toHaveLength(1);
    expect(within(screen.getByTestId('card-meta-row')).queryByTestId('good-time-s1')).toBeNull();
    expect(screen.getByTestId('good-time-s1')).toBeTruthy();
  });

  it('status passed: 시간 지났어요 칩만 있고 good-time 은 없다', async () => {
    await render(<CheckinCard item={item} onCheck={jest.fn()} status="passed" />);
    expect(screen.getByTestId('time-passed-s1')).toBeTruthy();
    expect(screen.queryByTestId('good-time-s1')).toBeNull();
    expect(within(screen.getByTestId('card-meta-row')).queryByTestId('time-passed-s1')).toBeNull();
  });

  it('ScheduleRow 도 CardMetaRow 를 쓴다', async () => {
    await render(<ScheduleRow item={item} onEdit={jest.fn()} onToggle={jest.fn()} />);
    expect(screen.getAllByTestId('card-meta-row')).toHaveLength(1);
  });

  it.each([
    ['CheckinCard', <CheckinCard key="c" item={item} onCheck={jest.fn()} />],
    ['ScheduleRow', <ScheduleRow key="r" item={item} onEdit={jest.fn()} onToggle={jest.fn()} />],
  ])('%s: 칩은 메타 행 안에서 marginLeft auto', async (_n, el) => {
    await render(el);
    const chip = within(screen.getByTestId('card-meta-row')).getByTestId('card-meta-chip');
    expect(StyleSheet.flatten(chip.props.style).marginLeft).toBe('auto');
  });

  it('시간 범위/정시 일정의 칩 래퍼 스타일이 같다', async () => {
    const chipStyle = async (el: React.ReactElement) => {
      const r = await render(el);
      const st = StyleSheet.flatten(screen.getByTestId('card-meta-chip').props.style);
      await r.unmount();
      return st;
    };
    const ranged = { ...item, window_minutes: 30 } as ScheduleItem;
    const a = await chipStyle(<ScheduleRow item={item} onEdit={jest.fn()} onToggle={jest.fn()} />);
    const b = await chipStyle(<ScheduleRow item={ranged} onEdit={jest.fn()} onToggle={jest.fn()} />);
    expect(b).toEqual(a);
    const c = await chipStyle(<CheckinCard item={item} onCheck={jest.fn()} />);
    const d = await chipStyle(<CheckinCard item={ranged} onCheck={jest.fn()} />);
    expect(d).toEqual(c);
  });

  it('시간 Text 2줄, 칩 Badge 1줄', async () => {
    await render(<ScheduleRow item={item} onEdit={jest.fn()} onToggle={jest.fn()} />);
    const row = screen.getByTestId('card-meta-row');
    const chip = within(row).getByTestId('card-meta-chip');
    expect(within(chip).getByText(/수유·식사/).props.numberOfLines).toBe(1);
    const time = row.children.find((c: any) => c !== chip && c.props?.numberOfLines) as any;
    expect(time.props.numberOfLines).toBe(2);
  });
});
