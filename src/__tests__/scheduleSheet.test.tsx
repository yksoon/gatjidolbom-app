import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ScheduleSheet } from '@/components/ScheduleSheet';
import type { ScheduleItem } from '@/domain/types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const item = { id: 's1', title: '이유식', category: 'feeding', schedule_type: 'recurring', scheduled_time: '15:15', scheduled_date: null, recurrence_days: [1], is_active: true } as unknown as ScheduleItem;

describe('일정 시간 선택 UI', () => {
  it('기존 15분 값이 보존되고, 시트에서 시를 바꿔도 분은 유지된다', async () => {
    const onSave = jest.fn();
    await render(<ScheduleSheet visible item={item} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    expect(screen.getByText('오후 3:15')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('schedule-time'));
    expect(screen.getByTestId('time-picker-value').props.children).toBe('오후 3:15');
    await fireEvent.press(screen.getByTestId('hour-7'));
    expect(screen.getByTestId('time-picker-value').props.children).toBe('오후 7:15');
    await fireEvent.press(screen.getByTestId('period-AM'));
    await fireEvent.press(screen.getByTestId('time-picker-done'));
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scheduled_time: '07:15' }));
  });
  it('저녁 칩은 19:00, 길이 칩은 종료 시간을 자동 계산', async () => {
    const onSave = jest.fn();
    await render(<ScheduleSheet visible item={item} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('quick-evening'));
    expect(screen.getByText('오후 7:00')).toBeTruthy();
    expect(screen.getByTestId('schedule-end').props.children).toBe('오후 8:00 · 자동 계산');
    await fireEvent.press(screen.getByTestId('dur-120'));
    expect(screen.getByTestId('schedule-end').props.children).toBe('오후 9:00 · 자동 계산');
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scheduled_time: '19:00' }));
  });
  it('스크롤 영역은 flexShrink 를 갖고, 저장·닫기는 스크롤 밖 하단 고정 footer 에 있다', async () => {
    await render(<ScheduleSheet visible item={null} defaultDate="2026-12-07" onClose={() => {}} onSave={() => {}} />);
    const scroll = screen.getByTestId('sheet-scroll');
    const flat = StyleSheet.flatten(scroll.props.style);
    expect(flat.flexShrink).toBe(1);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    const footer = screen.getByTestId('sheet-footer');
    expect(within(footer).getByTestId('schedule-save')).toBeTruthy();
    expect(within(scroll).queryByTestId('schedule-save')).toBeNull();
    expect(within(scroll).getByTestId('schedule-title')).toBeTruthy();
    expect(within(scroll).getByTestId('dow-0')).toBeTruthy();
  });
  it('수정 모드에서도 삭제 버튼이 footer 에 있다', async () => {
    await render(<ScheduleSheet visible item={item} defaultDate="2026-12-07" onClose={() => {}} onSave={() => {}} onDelete={() => {}} />);
    expect(within(screen.getByTestId('sheet-footer')).getByTestId('schedule-delete')).toBeTruthy();
  });
});
