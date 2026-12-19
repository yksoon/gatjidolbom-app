import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { SupabaseRepository } from '@/data/supabaseRepository';
import { setRepositoryForTest } from '@/data';
import { useApp } from '@/store/useApp';
import { ScheduleRow } from '@/components/ScheduleRow';
import CalendarScreen from '@/app/(tabs)/calendar';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem } from '@/domain/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

const base = { id: 's1', space_id: 'sp', title: '저녁 취침', category: 'feeding', schedule_type: 'recurring', scheduled_time: '20:30', scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '' } as ScheduleItem;

describe('일정 카테고리 수정 반영', () => {
  it('Supabase update payload 에 category 가 들어간다', async () => {
    const calls: { patch: unknown; col?: string; val?: unknown }[] = [];
    const client = {
      from: (t: string) => ({
        update: (patch: unknown) => ({ eq: async (col: string, val: unknown) => { expect(t).toBe('schedule_items'); calls.push({ patch, col, val }); return { error: null }; } }),
      }),
    };
    const repo = new SupabaseRepository(client as never);
    await repo.updateSchedule('s1', { title: 'x', category: 'nap', scheduled_time: '21:00', scheduled_date: null, recurrence_days: [1] });
    expect(calls[0].patch).toEqual({ title: 'x', category: 'nap', scheduled_time: '21:00', scheduled_date: null, recurrence_days: [1] });
    expect(calls[0]).toMatchObject({ col: 'id', val: 's1' });
  });

  it('캘린더 수정 시트에서 카테고리를 바꿔 저장하면 repository·store 에 반영된다', async () => {
    const repo = new LocalMockRepository(memStore());
    setRepositoryForTest(repo);
    await act(async () => { await useApp.getState().init(); });
    await act(async () => { await useApp.getState().addSchedule({ title: '저녁 취침', category: 'feeding', schedule_type: 'recurring', scheduled_time: '20:30', scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], window_minutes: null }); });
    const id = useApp.getState().schedule!.find((i) => i.title === '저녁 취침')!.id;

    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId(`edit-${id}`));
    await fireEvent.press(within(screen.getByTestId('sheet-scroll')).getByText(`${CATEGORY_EMOJI.nap} ${CATEGORY_LABEL.nap}`));
    await act(async () => { await fireEvent.press(screen.getByTestId('schedule-save')); });

    await waitFor(() => expect(useApp.getState().schedule!.find((i) => i.id === id)!.category).toBe('nap'));
    expect((await repo.load()).schedule.find((i) => i.id === id)!.category).toBe('nap');
  });
});

describe('ScheduleRow 탭 동작', () => {
  it('본문을 누르면 수정, 접근성 라벨은 "<제목> 일정 수정"', async () => {
    const onEdit = jest.fn(); const onToggle = jest.fn();
    await render(<ScheduleRow item={base} onEdit={onEdit} onToggle={onToggle} />);
    const body = screen.getByLabelText('저녁 취침 일정 수정');
    await fireEvent.press(body);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });
  it('토글을 누르면 카드 수정이 같이 실행되지 않는다', async () => {
    const onEdit = jest.fn(); const onToggle = jest.fn();
    await render(<ScheduleRow item={base} onEdit={onEdit} onToggle={onToggle} />);
    await fireEvent(screen.getByTestId('active-s1'), 'valueChange', false);
    expect(onToggle).toHaveBeenCalledWith(false);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
