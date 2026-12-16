import { isSpaceOwner } from '@/components/SpaceTimeZoneCard';
import { dateKey, kstParts, makeKst, makeZoned, nextKstMidnight, setSpaceTimeZone, spaceTimeZone, timeLabel, zonedParts, isDeviceOutsideSpaceZone } from '@/domain/kst';

afterEach(() => setSpaceTimeZone(undefined));

describe('공간 시간대 (kst.ts)', () => {
  it('기본 Asia/Seoul, 잘못된 값은 기본값', () => {
    expect(spaceTimeZone()).toBe('Asia/Seoul');
    setSpaceTimeZone('Mars/Olympus');
    expect(spaceTimeZone()).toBe('Asia/Seoul');
    setSpaceTimeZone('Europe/Madrid');
    expect(spaceTimeZone()).toBe('Europe/Madrid');
    setSpaceTimeZone(null);
    expect(spaceTimeZone()).toBe('Asia/Seoul');
  });
  it('서울: 기존 동작 유지', () => {
    expect(dateKey(new Date('2026-12-07T15:00:00Z'))).toBe('2026-12-08');
    expect(timeLabel(makeKst(2026, 12, 8, 7, 5))).toBe('07:05');
  });
  it('뉴욕 DST: 겨울 -5 · 여름 -4, makeKst 와 kstParts 가 왕복', () => {
    setSpaceTimeZone('America/New_York');
    expect(makeKst(2026, 12, 7, 8, 0).toISOString()).toBe('2026-12-07T13:00:00.000Z');
    expect(makeKst(2026, 7, 7, 8, 0).toISOString()).toBe('2026-07-07T12:00:00.000Z');
    expect(kstParts(new Date('2026-07-07T12:00:00Z'))).toMatchObject({ year: 2026, month: 7, day: 7, hour: 8, minute: 0, dow: 2 });
    expect(dateKey(new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07'); // 22:00 뉴욕
  });
  it('DST 전환일: 봄(없는 시각은 앞으로)·가을(겹침은 이른 쪽)', () => {
    // 뉴욕 2026-03-08 02:30 은 존재하지 않음 -> 03:30 EDT(07:30Z)
    expect(makeZoned('America/New_York', 2026, 3, 8, 2, 30).toISOString()).toBe('2026-03-08T07:30:00.000Z');
    // 2026-11-01 01:30 은 두 번 -> 이른 쪽(EDT, 05:30Z)
    expect(makeZoned('America/New_York', 2026, 11, 1, 1, 30).toISOString()).toBe('2026-11-01T05:30:00.000Z');
    // 마드리드 2026-03-29 00:00 CET -> 전날 23:00Z, 다음 날 자정은 CEST
    expect(makeZoned('Europe/Madrid', 2026, 3, 29, 0, 0).toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(makeZoned('Europe/Madrid', 2026, 3, 30, 0, 0).toISOString()).toBe('2026-03-29T22:00:00.000Z');
  });
  it('nextKstMidnight: 전환일에도 24시간이 아니라 다음 현지 자정', () => {
    setSpaceTimeZone('Europe/Madrid');
    expect(nextKstMidnight(new Date('2026-03-29T10:00:00Z')).toISOString()).toBe('2026-03-29T22:00:00.000Z'); // 3/30 00:00 CEST
    expect(nextKstMidnight(new Date('2026-03-28T10:00:00Z')).toISOString()).toBe('2026-03-28T23:00:00.000Z'); // 3/29 00:00 CET
  });
  it('zonedParts 자정은 hour 0(24 아님)', () => {
    expect(zonedParts(new Date('2026-12-07T05:00:00Z'), 'America/New_York').hour).toBe(0);
  });
  it('기기 ≠ 공간 시간대일 때만 안내', () => {
    expect(isDeviceOutsideSpaceZone('Asia/Seoul', 'Asia/Seoul')).toBe(false);
    expect(isDeviceOutsideSpaceZone('America/New_York', 'America/New_York')).toBe(false);
    expect(isDeviceOutsideSpaceZone('America/New_York', 'Asia/Seoul')).toBe(true);
  });
});

describe('공간 소유자 판정', () => {
  const members = [{ user_id: 'b', joined_at: '2026-01-02T00:00:00Z' }, { user_id: 'a', joined_at: '2026-01-01T00:00:00Z' }];
  it('가장 먼저 합류한 구성원만 소유자(데모는 항상)', () => {
    expect(isSpaceOwner(members, 'a', 'supabase')).toBe(true);
    expect(isSpaceOwner(members, 'b', 'supabase')).toBe(false);
    expect(isSpaceOwner(members, 'b', 'local-mock')).toBe(true);
    expect(isSpaceOwner(undefined, 'a', 'supabase')).toBe(false);
  });
});
