import { formatWindow, isInWindow, timeStatus, windowEnd } from '@/domain/timeWindow';
import { i18n } from '@/i18n';
import { retryWithoutWindow, isMissingWindowColumn } from '@/data/scheduleCompat';
import ko from '@/i18n/locales/ko.json';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import es from '@/i18n/locales/es.json';

const mk = (time: string, w: number | null | undefined) => ({ scheduled_time: time, window_minutes: w });

describe('timeWindow', () => {
  it('windowEnd: 없음/0 은 null, 60분은 끝 시각', () => {
    expect(windowEnd(mk('13:00', null))).toBeNull();
    expect(windowEnd(mk('13:00', undefined))).toBeNull();
    expect(windowEnd(mk('13:00', 0))).toBeNull();
    expect(windowEnd(mk('13:00', 60))).toEqual({ time: '14:00', nextDay: false });
    expect(windowEnd(mk('23:30', 60))).toEqual({ time: '00:30', nextDay: true });
  });
  it('formatWindow: 창 없으면 시작 시각, 있으면 범위(ko)', async () => {
    await i18n.changeLanguage('ko');
    expect(formatWindow(mk('13:00', null))).toBe('13:00');
    expect(formatWindow(mk('13:00', 60))).toBe('13:00~14:00 사이');
    expect(formatWindow(mk('23:30', 60))).toContain('00:30');
  });
  it('isInWindow 경계', () => {
    const w = mk('13:00', 60);
    expect(isInWindow(w, '13:00')).toBe(true);
    expect(isInWindow(w, '13:59')).toBe(true);
    expect(isInWindow(w, '14:00')).toBe(false);
    expect(isInWindow(w, '12:59')).toBe(false);
    expect(isInWindow(mk('13:00', null), '13:30')).toBe(false);
    const m = mk('23:30', 60);
    expect(isInWindow(m, '23:45')).toBe(true);
    expect(isInWindow(m, '00:15')).toBe(true);
    expect(isInWindow(m, '00:30')).toBe(false);
    expect(isInWindow(m, '12:00')).toBe(false);
  });
  it('4개 언어에 키가 있다', () => {
    for (const d of [ko, en, ja, es] as unknown as Record<string, Record<string, string>>[]) {
      expect(d.schedule.windowRange).toContain('{{start}}');
      expect(d.schedule.windowRangeNextDay).toContain('{{end}}');
      for (const k of ['windowNone', 'windowHint', 'windowHintNextDay', 'exact']) expect(d.calendar[k]).toBeTruthy();
      expect(d.today.goodTimeNow).toBeTruthy();
    }
  });
});

describe('retryWithoutWindow', () => {
  const missing = { message: "Could not find the 'window_minutes' column", code: 'PGRST204' };
  it('컬럼 없음 오류면 필드를 빼고 1회 재시도하고 diag 로그', async () => {
    const run = jest.fn().mockResolvedValueOnce({ error: missing }).mockResolvedValueOnce({ data: { id: 1 }, error: null });
    const log = jest.fn();
    const r = await retryWithoutWindow({ title: 'a', window_minutes: 60 }, run, log);
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1][0]).toEqual({ title: 'a' });
    expect(r.error).toBeNull();
    expect(log.mock.calls[0][0]).toContain('[diag]');
  });
  it('다른 오류·필드 없음이면 재시도하지 않는다', async () => {
    const run = jest.fn().mockResolvedValue({ error: { message: 'boom', code: '500' } });
    await retryWithoutWindow({ window_minutes: 60 }, run, jest.fn());
    expect(run).toHaveBeenCalledTimes(1);
    const run2 = jest.fn().mockResolvedValue({ error: missing });
    await retryWithoutWindow({ title: 'x' }, run2, jest.fn());
    expect(run2).toHaveBeenCalledTimes(1);
    expect(isMissingWindowColumn(null)).toBe(false);
  });
});

describe('timeStatus', () => {
  it('창 경계', () => {
    const w = mk('13:00', 60);
    expect(timeStatus(w, '12:59')).toBe('upcoming');
    expect(timeStatus(w, '13:00')).toBe('now');
    expect(timeStatus(w, '13:59')).toBe('now');
    expect(timeStatus(w, '14:00')).toBe('passed');
  });
  it('단일 시각', () => {
    const s = mk('20:30', null);
    expect(timeStatus(s, '20:29')).toBe('upcoming');
    expect(timeStatus(s, '20:30')).toBe('now');
    expect(timeStatus(s, '20:31')).toBe('passed');
  });
  it('자정 넘김', () => {
    const m = mk('23:30', 45);
    expect(timeStatus(m, '00:10')).toBe('upcoming');
    expect(timeStatus(m, '23:45')).toBe('now');
  });
  it('i18n timePassed 4종', () => {
    for (const l of [ko, en, ja, es]) expect((l as any).today.timePassed).toBeTruthy();
  });
});
