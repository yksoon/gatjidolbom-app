import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { todoSections } from '@/hooks/useTodoSections';
import TodoScreen from '@/app/(tabs)/calendar';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { RAIL_ICONS } from '@/components/TabRail';
import { t } from '@/i18n';
import type { ScheduleItem } from '@/domain/types';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const it_ = (over: Partial<ScheduleItem>): ScheduleItem => ({
  id: 'a', space_id: 's', title: '수유', category: 'feeding', schedule_type: 'recurring', scheduled_time: '09:00',
  scheduled_date: null, recurrence_days: [1, 2], is_active: true, created_at: '2026-12-01T00:00:00Z', ...over,
});
const TODAY = '2026-12-10';

describe('todoSections', () => {
  const list = [
    it_({ id: 'r1', scheduled_time: '10:00' }),
    it_({ id: 'r0', scheduled_time: '08:00' }),
    it_({ id: 'past', schedule_type: 'one_off', scheduled_date: '2026-12-09' }),
    it_({ id: 'today', schedule_type: 'one_off', scheduled_date: TODAY }),
    it_({ id: 'later', schedule_type: 'one_off', scheduled_date: '2026-12-20' }),
    it_({ id: 'later2', schedule_type: 'one_off', scheduled_date: '2026-12-20', scheduled_time: '07:00' }),
    it_({ id: 'rest', is_active: false }),
    it_({ id: 'restPast', schedule_type: 'one_off', scheduled_date: '2026-11-01', is_active: false }),
  ];
  const s = todoSections(list, TODAY);
  it('반복 일정은 시간순', () => expect(s.recurring.map((i) => i.id)).toEqual(['r0', 'r1']));
  it('지난 날짜 지정 일정은 숨기고, 오늘 이후는 날짜별로 묶는다', () => {
    expect(s.upcoming.map((g) => g.date)).toEqual([TODAY, '2026-12-20']);
    expect(s.upcoming[1].items.map((i) => i.id)).toEqual(['later2', 'later']);
    expect([...s.recurring, ...s.upcoming.flatMap((g) => g.items), ...s.resting].some((i) => i.id === 'past')).toBe(false);
  });
  it('쉬는 중은 따로 모으고 지난 일정은 거기서도 숨긴다', () => expect(s.resting.map((i) => i.id)).toEqual(['rest']));
});

describe('할 일 탭 화면', () => {
  beforeEach(async () => {
    useToday.setState({ todayKey: TODAY });
    await act(async () => {
      useApp.setState({ ready: true, members: [], logs: [], logDays: {}, schedule: [it_({ id: 'r1', title: '아침 수유' }), it_({ id: 'rest', title: '쉬는 일정', is_active: false })] } as never);
    });
  });
  it('섹션 제목·개수가 보이고 쉬는 중은 기본 접힘, 완료·logs 의존 없음', async () => {
    await render(<TodoScreen />);
    expect(screen.getByText(t('todo.sectionRecurring'))).toBeTruthy();
    expect(screen.getByText('아침 수유')).toBeTruthy();
    expect(screen.queryByText('쉬는 일정')).toBeNull();
    await fireEvent.press(screen.getByTestId('todo-resting-toggle'));
    expect(screen.getByText('쉬는 일정')).toBeTruthy();
  });
  it('일정이 없으면 빈 상태 문구', async () => {
    await act(async () => { useApp.setState({ schedule: [] } as never); });
    await render(<TodoScreen />);
    expect(screen.getByTestId('todo-empty')).toBeTruthy();
  });
});

describe('탭 구성', () => {
  it('탭 순서 오늘 · 할 일 · 돌봄 기록 · 설정, 할 일 아이콘은 checkbox', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/(tabs)/_layout.tsx'), 'utf8');
    const order = [...src.matchAll(/<Tabs\.Screen name="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['index', 'calendar', 'records', 'settings']);
    expect(RAIL_ICONS.calendar[0]).toBe('checkbox');
    expect(t('tabs.todo')).toBe('할 일');
  });
});

describe('fingerprint.config.js (1.1.0 런타임 분리)', () => {
  it('epoch extraSource 가 1.1 로 존재', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const cfg = require('../../fingerprint.config.js');
    expect(cfg.extraSources).toEqual([{ type: 'contents', id: 'gatjidolbom-runtime-epoch', contents: '1.1' }]);
  });
});
