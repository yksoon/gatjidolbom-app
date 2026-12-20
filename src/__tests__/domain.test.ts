import { makeKst } from '@/domain/kst';
import { resolveTimeSlot } from '@/domain/timeSlot';
import { canViewDay, getPlan, historyStartKey } from '@/utils/plan';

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

describe('플랜 날짜 경계 (historyStartKey / canViewDay)', () => {
  const free = getPlan(null);
  const today = '2026-12-20';
  it('무료 = 오늘 포함 30일: 시작일은 오늘-29일', () => {
    expect(historyStartKey(free, today)).toBe('2026-11-21');
    expect(canViewDay(free, '2026-11-21', today)).toBe(true);
    expect(canViewDay(free, '2026-11-20', today)).toBe(false);
  });
  it('오늘은 가능, 미래는 불가', () => {
    expect(canViewDay(free, today, today)).toBe(true);
    expect(canViewDay(free, '2026-12-21', today)).toBe(false);
  });
  it('유료는 보관 기간만큼', () => {
    const paid = { ...free, tier: 'paid' as const, historyDays: 3650 };
    expect(canViewDay(paid, '2026-01-01', today)).toBe(true);
  });
});
