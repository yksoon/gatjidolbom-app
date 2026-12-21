import { formatRecurrence } from '@/domain/recurrence';
import { splitToday } from '@/domain/today';
import { timeStatus } from '@/domain/timeWindow';
import { badgeCount } from '@/domain/badge';
import { buildQuickLog, timeSlotOf, QUICK_LOG_OPTIONS } from '@/domain/checkin';
import { migrateSnapshot, SCHEMA_VERSION } from '@/data/migrate';
import { buildSeed } from '@/data/seed';
import { makeKst } from '@/domain/kst';
import type { CheckinLog, ScheduleItem, SpaceMember } from '@/domain/types';

describe('formatRecurrence', () => {
  it('매일/평일/주말', () => {
    expect(formatRecurrence([0, 1, 2, 3, 4, 5, 6])).toBe('매일');
    expect(formatRecurrence([1, 2, 3, 4, 5])).toBe('평일(월~금)');
    expect(formatRecurrence([5, 4, 3, 2, 1])).toBe('평일(월~금)');
    expect(formatRecurrence([0, 6])).toBe('주말');
  });
  it('그 외는 월요일 시작 순서', () => {
    expect(formatRecurrence([5, 1, 3])).toBe('월·수·금');
    expect(formatRecurrence([0, 1])).toBe('월·일');
    expect(formatRecurrence([6, 2])).toBe('화·토');
    expect(formatRecurrence([])).toBe('반복 없음');
  });
});

const item = (id: string, time: string): ScheduleItem => ({
  id, space_id: 's', title: id, category: 'feeding', schedule_type: 'recurring', scheduled_time: time,
  scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '',
});
const logAt = (id: string, itemId: string | null, iso: string): CheckinLog => ({
  id, space_id: 's', schedule_item_id: itemId, actor_user_id: 'a', with_user_ids: [], category: 'feeding', time_slot: 'weekday_day',
  checked_at: iso, note: null, reaction: null,
});

describe('splitToday', () => {
  const key = '2026-12-07';
  const items = [item('c', '18:00'), item('a', '07:30'), item('b', '13:00')];
  it('미완료는 시간순, 완료는 최신순으로 분리하고 첫 미완료가 다음 순서', () => {
    const logs = [
      logAt('l1', 'a', makeKst(2026, 12, 7, 7, 40).toISOString()),
      logAt('l2', null, makeKst(2026, 12, 7, 9, 0).toISOString()), // 빠른 기록
      logAt('old', 'c', makeKst(2026, 12, 6, 18, 0).toISOString()), // 어제
    ];
    const v = splitToday(items, logs, key);
    expect(v.pending.map((i) => i.id)).toEqual(['b', 'c']);
    expect(v.doneLogs.map((l) => l.id)).toEqual(['l2', 'l1']);
    expect(v.nextId).toBe('b');
  });
  it('모두 완료면 nextId 없음', () => {
    const logs = items.map((i, n) => logAt('x' + n, i.id, makeKst(2026, 12, 7, 10 + n).toISOString()));
    expect(splitToday(items, logs, key).nextId).toBeNull();
  });
});

describe('빠른 기록', () => {
  it('schedule_item_id null, time_slot 자동 계산(가중치 없음)', () => {
    const day = buildQuickLog(QUICK_LOG_OPTIONS.find((o) => o.key === 'medicine')!, makeKst(2026, 12, 7, 10, 0));
    expect(day).toMatchObject({ schedule_item_id: null, category: 'medicine', time_slot: 'weekday_day' });
    expect(day).not.toHaveProperty('applied_weight');
    const night = buildQuickLog(QUICK_LOG_OPTIONS.find((o) => o.key === 'medicine')!, makeKst(2026, 12, 8, 2, 0));
    expect(night).toMatchObject({ time_slot: 'night' });
    expect(timeSlotOf(makeKst(2026, 12, 12, 12, 0))).toBe('weekend');
  });
});

describe('저장 데이터 마이그레이션', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  it('구버전 데이터(weights·applied_weight 포함)에서 가중치를 제거하고 버전을 올린다', () => {
    const v1: Record<string, unknown> = { ...buildSeed(now), weights: [{ id: 'w', category: 'outing', time_slot: 'all', weight: 2.1 }] };
    (v1.members as SpaceMember[])[0].display_name = '';
    (v1.logs as Record<string, unknown>[]).forEach((l) => { l.applied_weight = 1.5; });
    delete v1.schemaVersion;
    const m = migrateSnapshot(JSON.parse(JSON.stringify(v1)), now.toISOString())!;
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m).not.toHaveProperty('weights');
    expect(m.logs.every((l) => !('applied_weight' in l))).toBe(true);
    expect(m.members[0].display_name).toBe('엄마');
  });
  it('손상 데이터는 null', () => {
    expect(migrateSnapshot({ foo: 1 })).toBeNull();
    expect(migrateSnapshot(null)).toBeNull();
  });
});

describe('splitToday 시간 지난 항목과 깃발', () => {
  const key = '2026-12-07';
  const items = [{ ...item('a', '07:30'), window_minutes: 45 }, item('b', '12:00'), item('c', '18:00')] as ScheduleItem[];
  it('now 가 09:44 면 깃발은 점심으로', () => {
    const v = splitToday(items, [], key, '09:44');
    expect(v.nextId).toBe('b');
    expect(v.pending.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
  it('모두 지났으면 깃발 없음', () => {
    expect(splitToday(items, [], key, '23:00').nextId).toBeNull();
  });
  it('nowHHmm 생략 시 기존(첫 미완료)', () => {
    expect(splitToday(items, [], key).nextId).toBe('a');
  });
  it('불변식: now + passed == badgeCount', () => {
    for (const now of ['00:00', '07:30', '08:15', '09:44', '12:00', '12:01', '18:00', '23:59']) {
      const p = splitToday(items, [], key).pending;
      const n = p.filter((i) => timeStatus(i, now) !== 'upcoming').length;
      expect(n).toBe(badgeCount(items, [], key, now));
    }
  });
});
