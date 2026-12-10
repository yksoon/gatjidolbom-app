import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MonthGrid, shiftMonthKey } from '@/components/MonthGrid';
import { CategorySummary } from '@/components/CategorySummary';
import type { ScheduleItem } from '@/domain/types';

const item = (over: Partial<ScheduleItem>): ScheduleItem => ({
  id: 'a', space_id: 's', title: '수유', category: 'feeding', schedule_type: 'one_off', scheduled_time: '09:00',
  scheduled_date: '2026-12-10', recurrence_days: null, is_active: true, created_at: '2026-12-01T00:00:00Z', ...over,
});

describe('shiftMonthKey', () => {
  it.each([
    ['2026-12-10', 1, '2027-01-10'],
    ['2026-01-31', 1, '2026-02-28'],
    ['2026-01-15', -1, '2025-12-15'],
  ])('%s %i -> %s', (k, d, out) => expect(shiftMonthKey(k, d)).toBe(out));
});

describe('MonthGrid', () => {
  it('해당 월의 모든 날을 그리고 날짜 탭/월 이동이 선택 콜백을 부른다', async () => {
    const onSelect = jest.fn();
    await render(<MonthGrid selected="2026-12-10" todayKey="2026-12-10" schedule={[item({})]} onSelect={onSelect} />);
    expect(screen.getByTestId('month-title').props.children).toEqual([2026, '년 ', 12, '월']);
    expect(screen.getByTestId('month-day-2026-12-31')).toBeTruthy();
    expect(screen.queryByTestId('month-day-2026-12-32')).toBeNull();
    await fireEvent.press(screen.getByTestId('month-day-2026-12-24'));
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-24');
    await fireEvent.press(screen.getByTestId('month-next'));
    expect(onSelect).toHaveBeenLastCalledWith('2027-01-10');
  });
});

describe('CategorySummary', () => {
  it('일정이 있는 카테고리만 보여주고 비면 쉬어가는 문구', async () => {
    await render(<CategorySummary title="요약" rows={[{ category: 'feeding', done: 1, total: 2 }, { category: 'nap', done: 0, total: 0 }]} showDone />);
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.queryByText(/낮잠/)).toBeNull();
  });
  it('빈 목록', async () => {
    await render(<CategorySummary title="요약" rows={[]} />);
    expect(screen.getByText('쉬어가는 날이에요')).toBeTruthy();
  });
});
