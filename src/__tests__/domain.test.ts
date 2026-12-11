import { makeKst } from '@/domain/kst';
import { resolveTimeSlot } from '@/domain/timeSlot';
import { resolveWeight, clampWeight } from '@/domain/weights';
import { computeContribution, toPercents } from '@/domain/contribution';
import { getPlan } from '@/utils/plan';
import type { CheckinLog, SpaceMember, TaskWeight } from '@/domain/types';

// 2026-12-07 는 월요일, 12-12 토요일, 12-13 일요일
const at = (d: number, h: number, m = 0) => makeKst(2026, 12, d, h, m);

describe('resolveTimeSlot (Asia/Seoul)', () => {
  it('평일 주간/저녁 경계', () => {
    expect(resolveTimeSlot(at(7, 7, 0))).toBe('weekday_day');
    expect(resolveTimeSlot(at(7, 17, 59))).toBe('weekday_day');
    expect(resolveTimeSlot(at(7, 18, 0))).toBe('weekday_evening');
    expect(resolveTimeSlot(at(7, 22, 59))).toBe('weekday_evening');
  });
  it('야간 23:00~07:00 (요일 무관)', () => {
    expect(resolveTimeSlot(at(7, 23, 0))).toBe('night');
    expect(resolveTimeSlot(at(8, 6, 59))).toBe('night');
    expect(resolveTimeSlot(at(8, 7, 0))).toBe('weekday_day');
    expect(resolveTimeSlot(at(12, 3, 0))).toBe('night'); // 토요일 새벽
    expect(resolveTimeSlot(at(12, 23, 30))).toBe('night');
  });
  it('주말 07~23', () => {
    expect(resolveTimeSlot(at(12, 7, 0))).toBe('weekend');
    expect(resolveTimeSlot(at(13, 22, 59))).toBe('weekend');
  });
  it('기기 타임존과 무관하게 KST 로 해석 (UTC 22:00 = KST 07:00 다음날)', () => {
    expect(resolveTimeSlot(new Date('2026-12-06T22:00:00Z'))).toBe('weekday_day'); // 월 07:00 KST
    expect(resolveTimeSlot(new Date('2026-12-06T14:00:00Z'))).toBe('night'); // 일 23:00 KST
  });
});

const w = (category: TaskWeight['category'], time_slot: TaskWeight['time_slot'], weight: number): TaskWeight => ({
  id: category + time_slot, space_id: 's', category, time_slot, weight, updated_by: null, updated_at: '',
});

describe('resolveWeight', () => {
  const ws = [w('feeding', 'night', 1.5), w('feeding', 'all', 1.2), w('outing', 'all', 1.3)];
  it('정확 매칭 > all > 1.00', () => {
    expect(resolveWeight(ws, 'feeding', 'night')).toBe(1.5);
    expect(resolveWeight(ws, 'feeding', 'weekend')).toBe(1.2);
    expect(resolveWeight(ws, 'outing', 'night')).toBe(1.3);
    expect(resolveWeight(ws, 'nap', 'night')).toBe(1);
  });
  it('clampWeight 0.5~3.0, 0.1 단위', () => {
    expect(clampWeight(0.3)).toBe(0.5);
    expect(clampWeight(3.4)).toBe(3);
    expect(clampWeight(1.0 + 0.1 + 0.1)).toBe(1.2);
  });
});

describe('기여도', () => {
  const members: SpaceMember[] = ['a', 'b'].map((u) => ({ id: u, space_id: 's', user_id: u, display_name: u, role: 'parent', push_token: null, joined_at: '' }));
  const log = (actor: string, slot: CheckinLog['time_slot'], i: number): CheckinLog => ({
    id: `${actor}${slot}${i}`, space_id: 's', schedule_item_id: null, actor_user_id: actor, with_user_ids: [], category: 'feeding', time_slot: slot,
    checked_at: '2026-12-01T00:00:00Z', note: null, reaction: null, applied_weight: 1,
  });
  // 횟수는 5:5 로 같다
  const logs = [...[0, 1, 2, 3, 4].map((i) => log('a', 'night', i)), ...[0, 1, 2, 3, 4].map((i) => log('b', 'weekday_day', i))];
  it('횟수가 같아도 야간 가중치로 비율이 달라진다', () => {
    const c = computeContribution(logs, members, [w('feeding', 'night', 1.5)], 'current');
    expect(c.members[0].count).toBe(c.members[1].count);
    expect(c.members[0].percent).toBe(60);
    expect(c.members[1].percent).toBe(40);
  });
  it('가중치 변경이 즉시 반영(current) / 스냅샷은 그대로(snapshot)', () => {
    const before = computeContribution(logs, members, [], 'current');
    expect(before.members[0].percent).toBe(50);
    const after = computeContribution(logs, members, [w('feeding', 'night', 2.0)], 'current');
    expect(after.members[0].percent).toBe(67);
    expect(computeContribution(logs, members, [w('feeding', 'night', 2.0)], 'snapshot').members[0].percent).toBe(50);
  });
  it('함께 기록: 참여자 각자 전액·건수 +1, 구간 total 은 로그당 1회, togetherCount', () => {
    const together: CheckinLog = { ...log('a', 'night', 9), with_user_ids: ['b'] };
    const c = computeContribution([together], members, [w('feeding', 'night', 1.5)], 'current');
    expect(c.members.map((m) => m.weightSum)).toEqual([1.5, 1.5]);
    expect(c.members.map((m) => m.count)).toEqual([1, 1]);
    expect(c.members.map((m) => m.togetherCount)).toEqual([1, 1]);
    expect(c.members.map((m) => m.percent)).toEqual([50, 50]);
    expect(c.total).toBe(1.5);
    expect(c.count).toBe(1);
    expect(c.togetherCount).toBe(1);
    const night = c.bySlot.find((s) => s.key === 'night')!;
    expect(night.total).toBe(1.5);
    expect(night.percent).toBe(100);
    expect(night.byMember.map((m) => m.count)).toEqual([1, 1]);
    expect(c.byCategory.find((k) => k.key === 'feeding')!.total).toBe(1.5);
  });
  it('with 없는 구데이터(undefined)도 actor 만 집계', () => {
    const legacy = { ...log('a', 'night', 8), with_user_ids: undefined } as unknown as CheckinLog;
    const c = computeContribution([legacy], members, [], 'current');
    expect(c.members.map((m) => m.count)).toEqual([1, 0]);
    expect(c.togetherCount).toBe(0);
  });
  it('퍼센트 합은 항상 100, 빈 입력은 0', () => {
    expect(toPercents([1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(toPercents([0, 0])).toEqual([0, 0]);
  });
});

describe('getPlan', () => {
  const base = { id: 's', name: 'n', plan_tier: 'free' as const, ads_removed: false, archive_retention_days: 30, subscription_expires_at: null, created_at: '' };
  it('free: 광고 노출, 30일', () => {
    const p = getPlan(base);
    expect(p).toMatchObject({ tier: 'free', showAds: true, archiveEnabled: false, historyDays: 30 });
  });
  it('paid: 광고 제거 + 아카이브', () => {
    const p = getPlan({ ...base, plan_tier: 'paid', ads_removed: true, archive_retention_days: 3650 });
    expect(p).toMatchObject({ tier: 'paid', showAds: false, archiveEnabled: true });
  });
  it('만료된 구독은 free', () => {
    expect(getPlan({ ...base, plan_tier: 'paid', subscription_expires_at: '2020-01-01T00:00:00Z' }).tier).toBe('free');
  });
});
