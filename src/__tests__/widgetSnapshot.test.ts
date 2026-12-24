import vectors from '../__fixtures__/widgetPickVectors.json';
import { setSpaceTimeZone } from '@/domain/kst';
import { WIDGET_PASSED_GRACE_MINUTES, buildWidgetSnapshot, minuteOfDay, pickWidgetNext, snapshotContentKey, todayProgress, type WidgetItem } from '@/domain/widgetSnapshot';
import type { CheckinLog, ScheduleItem } from '@/domain/types';

const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const mk = (a: (string | boolean | null)[]): WidgetItem => ({ id: a[0] as string, emoji: '🌙', start: a[1] as string, end: a[2] as string | null, nextDay: a[3] as boolean, title: a[0] as string });

describe('pickWidgetNext 공용 벡터(Swift·Kotlin 도 같은 JSON 으로 검증)', () => {
  test('유예 상수는 60분', () => expect(WIDGET_PASSED_GRACE_MINUTES).toBe(vectors.graceMinutes));
  test.each(vectors.cases)('$name', (c) => {
    const r = pickWidgetNext(c.items.map(mk), c.done, hm(c.now), vectors.graceMinutes);
    expect(r.next?.id ?? null).toBe(c.next);
    expect(r.late).toBe(c.late);
    expect(r.then.map((i) => i.id)).toEqual(c.then);
  });
  test('유예 0이면 지난 일정은 건너뛴다(60분 규칙을 쉽게 뺄 수 있음)', () => {
    const r = pickWidgetNext([mk(['a', '17:30', null, false]), mk(['b', '19:00', null, false])], [], hm('17:40'), 0);
    expect(r.next?.id).toBe('b');
  });
});

const item = (id: string, over: Partial<ScheduleItem> = {}): ScheduleItem => ({
  id, space_id: 's', title: id, category: 'nap', schedule_type: 'recurring', scheduled_time: '10:00', scheduled_date: null,
  recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '2026-12-01T00:00:00Z', ...over,
});

describe('buildWidgetSnapshot', () => {
  beforeEach(() => setSpaceTimeZone('Asia/Seoul'));
  const now = new Date('2026-12-24T01:00:00Z'); // KST 10:00
  test('오늘부터 7일을 펼치고 오늘 완료만 채운다', () => {
    const logs = [{ id: 'l', schedule_item_id: 'a', checked_at: '2026-12-24T00:30:00Z' }] as unknown as CheckinLog[];
    const s = buildWidgetSnapshot({ schedule: [item('a'), item('b', { schedule_type: 'one_off', recurrence_days: null, scheduled_date: '2026-12-26' }), item('x', { is_active: false })], logs, meName: '엄마', lang: 'ko' }, now, now);
    expect(s.version).toBe(2);
    expect(s.days).toHaveLength(7);
    expect(s.days[0].date).toBe('2026-12-24');
    expect(s.days[0].items.map((i) => i.id)).toEqual(['a']);
    expect(s.days[0].doneIds).toEqual(['a']);
    expect(s.days[1].doneIds).toEqual([]);
    expect(s.days[2].items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(s.timeZone).toBe('Asia/Seoul');
    expect(todayProgress(s.days[0])).toEqual({ done: 1, total: 1 });
  });
  test('창은 end·nextDay 로 펼친다', () => {
    const s = buildWidgetSnapshot({ schedule: [item('w', { scheduled_time: '23:00', window_minutes: 120 })], logs: [], meName: '', lang: 'en' }, now, now);
    expect(s.days[0].items[0]).toMatchObject({ start: '23:00', end: '01:00', nextDay: true, emoji: '🌙' });
  });
  test('내용 키는 loadedAt 에 영향받지 않는다', () => {
    const a = buildWidgetSnapshot({ schedule: [item('a')], logs: [], meName: '', lang: 'ko' }, new Date(1), now);
    const b = buildWidgetSnapshot({ schedule: [item('a')], logs: [], meName: '', lang: 'ko' }, new Date(99999), now);
    expect(snapshotContentKey(a)).toBe(snapshotContentKey(b));
  });
  test('공간 시간대 기준 분', () => {
    expect(minuteOfDay(now, 'Asia/Seoul')).toBe(600);
    expect(minuteOfDay(new Date('2026-07-01T12:00:00Z'), 'America/New_York')).toBe(480);
  });
});
