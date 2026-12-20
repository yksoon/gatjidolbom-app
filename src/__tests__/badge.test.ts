import { badgeCount, badgeSteps } from '@/domain/badge';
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
    expect(badgeCount([item('a'), item('b'), item('c')], [], KEY, '23:59')).toBe(3);
  });
  it('일부 완료', () => {
    expect(badgeCount([item('a'), item('b'), item('c')], [log('a', today)], KEY, '23:59')).toBe(2);
  });
  it('전부 완료 0', () => {
    expect(badgeCount([item('a'), item('b')], [log('a', today), log('b', today)], KEY, '23:59')).toBe(0);
  });
  it('어제 로그는 무시', () => {
    expect(badgeCount([item('a')], [log('a', '2026-12-06T01:00:00Z')], KEY, '23:59')).toBe(1);
  });
  it('빠른 기록은 영향 없음', () => {
    expect(badgeCount([item('a')], [log(null, today)], KEY, '23:59')).toBe(1);
  });
  it('요일 미해당 일정 제외', () => {
    expect(badgeCount([item('a', [2]), item('b', [1])], [], KEY, '23:59')).toBe(1);
  });
  it('99 상한', () => {
    const many = Array.from({ length: 120 }, (_, i) => item(`i${i}`));
    expect(badgeCount(many, [], KEY, '23:59')).toBe(99);
  });
});

describe('badgeCount 시각 규칙', () => {
  const at = (id: string, t: string) => item(id, [1], { scheduled_time: t });
  const sched = [at('a', '08:00'), at('b', '10:00'), at('c', '12:00'), at('d', '20:00')];
  it('시작 전 일정은 제외', () => {
    expect(badgeCount(sched, [], KEY, '07:59')).toBe(0);
    expect(badgeCount(sched, [], KEY, '09:00')).toBe(1);
  });
  it('정각 포함', () => {
    expect(badgeCount(sched, [], KEY, '10:00')).toBe(2);
  });
  it('완료하면 감소, 시각이 지나면 증가, 자정까지 유지', () => {
    expect(badgeCount(sched, [log('a', today)], KEY, '10:00')).toBe(1);
    expect(badgeCount(sched, [], KEY, '12:00')).toBe(3);
    expect(badgeCount(sched, [], KEY, '23:59')).toBe(4);
  });
  it('다음 날(자정 지남) 키로는 새로 시작', () => {
    expect(badgeCount(sched, [], '2026-12-08', '00:00')).toBe(0);
  });
  it('시작 시각이 HH:mm:ss 여도 동작', () => {
    expect(badgeCount([at('a', '08:00:00')], [], KEY, '08:00')).toBe(1);
  });
});

describe('badgeSteps', () => {
  const at = (id: string, t: string) => item(id, [1], { scheduled_time: t });
  it('시작 전 미완료만 누적, 현재 값 포함', () => {
    const s = [at('a', '08:00'), at('b', '12:00'), at('c', '18:00')];
    expect(badgeSteps(s, [], KEY, '09:00')).toEqual([{ at: '12:00', count: 2 }, { at: '18:00', count: 3 }]);
  });
  it('같은 시각 병합', () => {
    const s = [at('a', '12:00'), at('b', '12:00'), at('c', '13:00')];
    expect(badgeSteps(s, [], KEY, '09:00')).toEqual([{ at: '12:00', count: 2 }, { at: '13:00', count: 3 }]);
  });
  it('완료한 일정·정각·지난 일정은 단계에서 제외', () => {
    const s = [at('a', '12:00'), at('b', '13:00')];
    expect(badgeSteps(s, [log('a', today)], KEY, '09:00')).toEqual([{ at: '13:00', count: 1 }]);
    expect(badgeSteps(s, [], KEY, '13:00')).toEqual([]);
  });
  it('20개 상한, 99 상한', () => {
    const many = Array.from({ length: 150 }, (_, i) => at(`i${i}`, `${String(Math.floor(i / 6) % 24).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}`));
    const steps = badgeSteps(many, [], KEY, '00:00');
    expect(steps.length).toBeLessThanOrEqual(20);
    expect(steps.every((x) => x.count <= 99)).toBe(true);
  });
});
