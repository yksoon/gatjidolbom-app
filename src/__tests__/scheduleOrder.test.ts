import { compareScheduleItems, itemsForDate } from '@/domain/schedule';
import { splitToday } from '@/domain/today';
import type { ScheduleItem } from '@/domain/types';

const mk = (id: string, title: string, time: string, w?: number | null): ScheduleItem => ({
  id, space_id: 's', title, category: 'feeding', schedule_type: 'recurring', scheduled_time: time,
  scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '',
  window_minutes: w,
});
const key = '2026-12-21';
const titles = (l: ScheduleItem[]) => l.map((i) => i.title);

describe('compareScheduleItems', () => {
  const skin = mk('a', '피부 약', '20:30', null);
  const sleep = mk('b', '저녁 취침', '20:30', 30);
  it('단일 시각이 범위보다 먼저(입력 순서 무관)', () => {
    expect(titles([skin, sleep].sort(compareScheduleItems))).toEqual(['피부 약', '저녁 취침']);
    expect(titles([sleep, skin].sort(compareScheduleItems))).toEqual(['피부 약', '저녁 취침']);
    expect(titles(itemsForDate([sleep, skin], key))).toEqual(['피부 약', '저녁 취침']);
  });
  it('같은 시작의 범위는 짧은 쪽이 먼저', () => {
    const l = [mk('a', 'x', '20:30', 60), mk('b', 'y', '20:30', 30)].sort(compareScheduleItems);
    expect(l.map((i) => i.id)).toEqual(['b', 'a']);
  });
  it('시작 시각이 다르면 시각순', () => {
    const l = [mk('a', 'x', '20:30', null), mk('b', 'y', '20:00', 120)].sort(compareScheduleItems);
    expect(l.map((i) => i.id)).toEqual(['b', 'a']);
  });
  it('20:30:00 과 20:30 은 같은 시각', () => {
    const l = [mk('a', 'x', '20:30:00', 30), mk('b', 'y', '20:30', null)].sort(compareScheduleItems);
    expect(l.map((i) => i.id)).toEqual(['b', 'a']);
  });
  it('모두 같으면 제목, 그다음 id', () => {
    const l = [mk('2', '나', '08:00'), mk('1', '다', '08:00'), mk('0', '가', '08:00')].sort(compareScheduleItems);
    expect(titles(l)).toEqual(['가', '나', '다']);
    const m = [mk('2', '가', '08:00'), mk('1', '가', '08:00')].sort(compareScheduleItems);
    expect(m.map((i) => i.id)).toEqual(['1', '2']);
  });
  it('splitToday nextId 는 단일 시각 항목', () => {
    expect(splitToday([sleep, skin], [], key).nextId).toBe('a');
  });
});
