import { badgeCount } from '@/domain/badge';
import type { CheckinLog, ScheduleItem } from '@/domain/types';

const KEY = '2026-12-07'; // 월요일
const item = (id: string, days: number[] | null = [1], over: Partial<ScheduleItem> = {}): ScheduleItem => ({
  id, space_id: 's', title: id, category: 'feeding', schedule_type: 'recurring', scheduled_time: '09:00',
  scheduled_date: null, recurrence_days: days, is_active: true, created_at: '', ...over,
});
const log = (itemId: string | null, at: string): CheckinLog => ({
  id: `l-${itemId}-${at}`, space_id: 's', schedule_item_id: itemId, actor_user_id: 'u', with_user_ids: [], category: 'feeding',
  time_slot: 'weekday_day', checked_at: at, note: null, reaction: null, applied_weight: 1,
});
const today = '2026-12-07T01:00:00Z'; // KST 10:00

describe('badgeCount', () => {
  it('미완료 N', () => {
    expect(badgeCount([item('a'), item('b'), item('c')], [], KEY)).toBe(3);
  });
  it('일부 완료', () => {
    expect(badgeCount([item('a'), item('b'), item('c')], [log('a', today)], KEY)).toBe(2);
  });
  it('전부 완료 0', () => {
    expect(badgeCount([item('a'), item('b')], [log('a', today), log('b', today)], KEY)).toBe(0);
  });
  it('어제 로그는 무시', () => {
    expect(badgeCount([item('a')], [log('a', '2026-12-06T01:00:00Z')], KEY)).toBe(1);
  });
  it('빠른 기록은 영향 없음', () => {
    expect(badgeCount([item('a')], [log(null, today)], KEY)).toBe(1);
  });
  it('요일 미해당 일정 제외', () => {
    expect(badgeCount([item('a', [2]), item('b', [1])], [], KEY)).toBe(1);
  });
  it('99 상한', () => {
    const many = Array.from({ length: 120 }, (_, i) => item(`i${i}`));
    expect(badgeCount(many, [], KEY)).toBe(99);
  });
});
