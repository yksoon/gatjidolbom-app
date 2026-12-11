import { formatRecurrence } from '@/domain/recurrence';
import { splitToday } from '@/domain/today';
import { buildQuickLog, checkinMeta, QUICK_LOG_OPTIONS } from '@/domain/checkin';
import { CORE_WEIGHT_RULES, coreWeightRows, coreWeightValue } from '@/domain/coreWeights';
import { computeContribution } from '@/domain/contribution';
import { buildInsight } from '@/domain/insight';
import { migrateSnapshot, SCHEMA_VERSION } from '@/data/migrate';
import { buildSeed } from '@/data/seed';
import { DEFAULT_WEIGHT_ROWS } from '@/data/defaults';
import { makeKst } from '@/domain/kst';
import { resolveWeight } from '@/domain/weights';
import type { CheckinLog, ScheduleItem, SpaceMember, TaskWeight } from '@/domain/types';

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
  checked_at: iso, note: null, reaction: null, applied_weight: 1,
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
  const ws: TaskWeight[] = DEFAULT_WEIGHT_ROWS.map((r, i) => ({ id: String(i), space_id: 's', ...r, updated_by: null, updated_at: '' }));
  it('schedule_item_id null, time_slot·applied_weight 자동 계산', () => {
    const day = buildQuickLog(QUICK_LOG_OPTIONS.find((o) => o.key === 'medicine')!, ws, makeKst(2026, 12, 7, 10, 0));
    expect(day).toMatchObject({ schedule_item_id: null, category: 'medicine', time_slot: 'weekday_day', applied_weight: 1.2 });
    const night = buildQuickLog(QUICK_LOG_OPTIONS.find((o) => o.key === 'medicine')!, ws, makeKst(2026, 12, 8, 2, 0));
    expect(night).toMatchObject({ time_slot: 'night', applied_weight: 1.5 }); // 정확 매칭(night) > all
    expect(checkinMeta(ws, 'hygiene', makeKst(2026, 12, 12, 12, 0))).toEqual({ time_slot: 'weekend', applied_weight: 1 });
  });
});

describe('핵심 가중치 매핑', () => {
  const ws: TaskWeight[] = DEFAULT_WEIGHT_ROWS.map((r, i) => ({ id: String(i), space_id: 's', ...r, updated_by: null, updated_at: '' }));
  it('기본값 1.5 / 1.3 / 1.2', () => {
    expect(CORE_WEIGHT_RULES.map((r) => coreWeightValue(ws, r.id))).toEqual([1.5, 1.3, 1.2]);
  });
  it('night -> 모든 카테고리 night 행, outing -> outing/all, medicine -> medicine/all', () => {
    const n = coreWeightRows('night', 1.8);
    expect(n).toHaveLength(6);
    expect(n.every((r) => r.time_slot === 'night' && r.weight === 1.8)).toBe(true);
    expect(coreWeightRows('outing', 1.4)).toEqual([{ category: 'outing', time_slot: 'all', weight: 1.4 }]);
    expect(coreWeightRows('medicine', 9)).toEqual([{ category: 'medicine', time_slot: 'all', weight: 3 }]); // 상한 클램프
  });
  it('변경이 기여도 재계산에 즉시 반영, 야간 정확 매칭이 all 보다 우선', () => {
    const members: SpaceMember[] = ['a', 'b'].map((u) => ({ id: u, space_id: 's', user_id: u, display_name: u, role: 'parent', push_token: null, joined_at: '' }));
    const l = (actor: string, cat: CheckinLog['category'], slot: CheckinLog['time_slot'], i: number): CheckinLog => ({ ...logAt(actor + i, null, '2026-12-01T00:00:00Z'), actor_user_id: actor, category: cat, time_slot: slot });
    const logs = [l('a', 'medicine', 'weekday_day', 1), l('b', 'medicine', 'weekday_day', 2), l('b', 'medicine', 'night', 3)];
    const before = computeContribution(logs, members, ws, 'current');
    const next = ws.map((w) => (w.category === 'medicine' && w.time_slot === 'all' ? { ...w, weight: 2.0 } : w));
    const after = computeContribution(logs, members, next, 'current');
    // a 는 주간 투약 1건뿐: 1.2/3.9=31% -> 2.0/5.5=36%  (야간 1.5 는 그대로)
    expect([before.members[0].percent, after.members[0].percent]).toEqual([31, 36]);
    expect(resolveWeight(next, 'medicine', 'night')).toBe(1.5); // night 정확 매칭 우선
    expect(resolveWeight(next, 'medicine', 'weekday_day')).toBe(2);
    expect(after.bySlot.find((b) => b.key === 'weekday_day')!.byMember[0].count).toBe(1);
  });
});

describe('buildInsight', () => {
  const members: SpaceMember[] = ['a', 'b'].map((u) => ({ id: u, space_id: 's', user_id: u, display_name: u, role: 'parent', push_token: null, joined_at: '' }));
  it('기록이 없으면 격려 문구', () => {
    expect(buildInsight(computeContribution([], members, []))).toContain('아직 쌓인 기록이 없어요');
  });
  it('상위 시간대·카테고리를 승패 표현 없이 서술', () => {
    const mk = (i: number, slot: CheckinLog['time_slot'], cat: CheckinLog['category']): CheckinLog => ({ ...logAt('x' + i, null, '2026-12-01T00:00:00Z'), time_slot: slot, category: cat });
    const logs = [mk(1, 'night', 'feeding'), mk(2, 'night', 'feeding'), mk(3, 'night', 'feeding'), mk(4, 'weekday_day', 'outing')];
    const text = buildInsight(computeContribution(logs, members, []), '이번 주');
    expect(text).toBe('이번 주는 야간·새벽 돌봄과 수유·식사 비중이 높았어요');
    expect(text).not.toMatch(/이겼|승|순위|1등|더 많이/);
  });
});

describe('저장 데이터 마이그레이션', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  it('v1 데이터(투약 가중치 없음)에 기본값을 채우고 버전을 올린다', () => {
    const v1: Record<string, unknown> = { ...buildSeed(now) };
    v1.weights = (v1.weights as TaskWeight[]).filter((w) => !(w.category === 'medicine' && w.time_slot === 'all'));
    (v1.members as SpaceMember[])[0].display_name = '';
    delete v1.schemaVersion;
    const m = migrateSnapshot(JSON.parse(JSON.stringify(v1)), now.toISOString())!;
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.weights.find((w) => w.category === 'medicine' && w.time_slot === 'all')!.weight).toBe(1.2);
    expect(m.members[0].display_name).toBe('엄마');
  });
  it('사용자가 정한 값은 보존하고, 손상 데이터는 null', () => {
    const v1 = JSON.parse(JSON.stringify(buildSeed(now)));
    v1.weights.find((w: TaskWeight) => w.category === 'outing').weight = 2.1;
    expect(migrateSnapshot(v1)!.weights.find((w) => w.category === 'outing')!.weight).toBe(2.1);
    expect(migrateSnapshot({ foo: 1 })).toBeNull();
    expect(migrateSnapshot(null)).toBeNull();
  });
});
