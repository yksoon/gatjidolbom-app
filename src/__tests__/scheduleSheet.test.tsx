import React from 'react';
import { StyleSheet, TextInput } from 'react-native';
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
  it('새 일정은 정시 기본, 시간대 선택 시 안내 문구와 저장값에 window_minutes 가 반영된다', async () => {
    const onSave = jest.fn();
    await render(<ScheduleSheet visible item={null} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    expect(screen.getByTestId('schedule-window-hint').props.children).toBe('정시에 알려 드려요');
    expect(screen.getByTestId('dur-exact').props.accessibilityState?.selected ?? true).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('schedule-title'), '낮잠');
    await fireEvent.press(screen.getByTestId('quick-evening'));
    await fireEvent.press(screen.getByTestId('dur-60'));
    expect(screen.getByTestId('schedule-window-hint').props.children).toBe('오후 7:00 ~ 오후 8:00 사이에 하면 돼요');
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scheduled_time: '19:00', window_minutes: 60 }));
  });
  it('정시로 저장하면 window_minutes 는 null', async () => {
    const onSave = jest.fn();
    await render(<ScheduleSheet visible item={null} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    await fireEvent.changeText(screen.getByTestId('schedule-title'), '약');
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ window_minutes: null }));
  });
  it('수정 모드는 저장된 window_minutes 를 복원하고 자정 넘김을 안내한다', async () => {
    const onSave = jest.fn();
    const w = { ...item, scheduled_time: '23:30', window_minutes: 60 } as ScheduleItem;
    await render(<ScheduleSheet visible item={w} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    expect(screen.getByTestId('schedule-window-hint').props.children).toBe('오후 11:30 ~ 다음 날 오전 12:30 사이에 하면 돼요');
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ window_minutes: 60 }));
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
  it('목록에 없는 저장값(45)은 추가 칩으로 선택 상태 유지', async () => {
    const onSave = jest.fn();
    const w = { ...item, window_minutes: 45 } as ScheduleItem;
    await render(<ScheduleSheet visible item={w} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    expect(screen.getByTestId('dur-45')).toBeTruthy();
    expect(screen.queryByTestId('dur-15')).toBeNull();
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ window_minutes: 45 }));
  });
});

describe('ScheduleSheet 빈 제목', () => {
  it('제목이 공백이면 저장하지 않고 제목 입력에 포커스한다', async () => {
    const onSave = jest.fn();
    const focus = jest.spyOn(TextInput.prototype, 'focus').mockImplementation(() => {});
    await render(<ScheduleSheet visible item={null} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    await fireEvent.changeText(screen.getByTestId('schedule-title'), '   ');
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    focus.mockRestore();
  });
  it('빈 제목 저장 시 오류가 제목 입력 아래에 뜨고 저장되지 않으며, 입력하면 해제된다', async () => {
    const onSave = jest.fn();
    await render(<ScheduleSheet visible item={null} defaultDate="2026-12-07" onClose={() => {}} onSave={onSave} />);
    const focus = jest.spyOn(TextInput.prototype, 'focus').mockImplementation(() => {});
    await fireEvent.press(screen.getByTestId('schedule-save'));
    expect(screen.getByTestId('schedule-title-error')).toBeTruthy();
    expect(screen.getAllByText('일정 이름을 적어 주세요.')).toHaveLength(1);
    expect(onSave).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    focus.mockRestore();
    await fireEvent.changeText(screen.getByTestId('schedule-title'), '약');
    expect(screen.queryByTestId('schedule-title-error')).toBeNull();
  });

  describe('한 번만 일정의 날짜 달력', () => {
    const { dateKey, addDaysKey } = jest.requireActual('@/domain/kst');
    const today = dateKey(new Date());
    it('칩 라벨은 한 번만, 날짜 칩을 누르면 달력이 펼쳐지고 지난 날짜는 막히며 미래 날짜를 고르면 접힌다', async () => {
      const onSave = jest.fn();
      await render(<ScheduleSheet visible item={null} defaultDate={today} onClose={() => {}} onSave={onSave} />);
      expect(screen.getByText('한 번만')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('type-one_off'));
      expect(screen.queryByTestId('date-calendar')).toBeNull();
      expect(screen.getByTestId('date-chip').props.accessibilityState.expanded).toBe(false);
      await fireEvent.press(screen.getByTestId('date-chip'));
      expect(screen.getByTestId('date-calendar')).toBeTruthy();
      expect(screen.getByTestId('date-chip').props.accessibilityState.expanded).toBe(true);
      expect(screen.getByTestId('month-prev').props.accessibilityState?.disabled).toBe(true);
      expect(screen.getByTestId('date-prev').props.accessibilityState.disabled).toBe(true);
      const future = addDaysKey(today, 21);
      if (future.slice(0, 7) !== today.slice(0, 7)) await fireEvent.press(screen.getByTestId('month-next'));
      await fireEvent.press(screen.getByTestId(`month-day-${future}`));
      expect(screen.queryByTestId('date-calendar')).toBeNull();
      await fireEvent.changeText(screen.getByTestId('schedule-title'), '병원');
      await fireEvent.press(screen.getByTestId('schedule-save'));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scheduled_date: future }));
    });
    it('이미 지난 one_off 날짜는 그대로 유지되고 지난 날은 달력에서 선택할 수 없다', async () => {
      const past = { ...item, schedule_type: 'one_off', scheduled_date: '2020-01-05', recurrence_days: null } as unknown as ScheduleItem;
      const onSave = jest.fn();
      await render(<ScheduleSheet visible item={past} defaultDate={today} onClose={() => {}} onSave={onSave} />);
      await fireEvent.press(screen.getByTestId('date-chip'));
      expect(screen.getByTestId('month-day-2020-01-06').props.accessibilityState.disabled).toBe(true);
      await fireEvent.press(screen.getByTestId('schedule-save'));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scheduled_date: '2020-01-05' }));
    });
  });
});
