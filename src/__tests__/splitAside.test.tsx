import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MonthGrid, shiftMonthKey } from '@/components/MonthGrid';
import { CategorySummary } from '@/components/CategorySummary';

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
    await render(<MonthGrid selected="2026-12-10" todayKey="2026-12-10" marked={new Set(['2026-12-10'])} onSelect={onSelect} />);
    expect(screen.getByTestId('month-title').props.children).toBe('2026년 12월');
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

describe('MonthGrid 기록 점·선택 불가', () => {
  it('marked 날짜에만 점과 a11y 라벨, isDisabled 날짜는 선택 불가', async () => {
    const onSelect = jest.fn();
    await render(<MonthGrid selected="2026-12-10" todayKey="2026-12-10" marked={new Set(['2026-12-05'])} isDisabled={(k) => k > '2026-12-10'} onSelect={onSelect} />);
    expect(screen.getByTestId('month-mark-2026-12-05')).toBeTruthy();
    expect(screen.queryByTestId('month-mark-2026-12-06')).toBeNull();
    expect(screen.getByTestId('month-day-2026-12-05').props.accessibilityLabel).toBe('5일, 기록 있음');
    const future = screen.getByTestId('month-day-2026-12-20');
    expect(future.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(future);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('canPrev=false 면 이전 달 버튼이 비활성', async () => {
    const onMonth = jest.fn();
    await render(<MonthGrid selected="2026-12-10" month="2026-12" todayKey="2026-12-10" marked={new Set()} onSelect={jest.fn()} onMonth={onMonth} canPrev={false} />);
    await fireEvent.press(screen.getByTestId('month-prev'));
    expect(onMonth).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('month-next'));
    expect(onMonth).toHaveBeenCalledWith(1);
  });
});
