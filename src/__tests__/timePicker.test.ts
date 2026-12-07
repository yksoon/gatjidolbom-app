import { addMinutes, ceilTo10, endOf, formatDuration, formatTimeKo, from12h, nearestMinuteChip, quickPick, to12h } from '@/domain/timePicker';

describe('12/24시간 변환', () => {
  it('to12h', () => {
    expect(to12h('00:00')).toEqual({ period: 'AM', hour12: 12, minute: 0 });
    expect(to12h('00:15')).toEqual({ period: 'AM', hour12: 12, minute: 15 });
    expect(to12h('09:05')).toEqual({ period: 'AM', hour12: 9, minute: 5 });
    expect(to12h('12:00')).toEqual({ period: 'PM', hour12: 12, minute: 0 });
    expect(to12h('15:30')).toEqual({ period: 'PM', hour12: 3, minute: 30 });
    expect(to12h('23:59')).toEqual({ period: 'PM', hour12: 11, minute: 59 });
  });
  it('from12h', () => {
    expect(from12h('AM', 12, 0)).toBe('00:00');
    expect(from12h('PM', 12, 0)).toBe('12:00');
    expect(from12h('AM', 9, 5)).toBe('09:05');
    expect(from12h('PM', 3, 30)).toBe('15:30');
    expect(from12h('PM', 11, 50)).toBe('23:50');
  });
  it('왕복 변환은 모든 시각에서 보존된다(15분 같은 비10분 단위 포함)', () => {
    for (let h = 0; h < 24; h++) for (const m of [0, 15, 45, 59]) {
      const t = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const c = to12h(t);
      expect(from12h(c.period, c.hour12, c.minute)).toBe(t);
    }
  });
  it('표시 형식', () => {
    expect(formatTimeKo('15:30')).toBe('오후 3:30');
    expect(formatTimeKo('00:00')).toBe('오전 12:00');
    expect(formatTimeKo('12:05')).toBe('오후 12:05');
    expect(formatTimeKo('09:15')).toBe('오전 9:15');
  });
  it('분 칩은 가장 가까운 값을 강조하고 50을 넘지 않는다', () => {
    expect(nearestMinuteChip(0)).toBe(0);
    expect(nearestMinuteChip(14)).toBe(10);
    expect(nearestMinuteChip(16)).toBe(20);
    expect(nearestMinuteChip(59)).toBe(50);
  });
});

describe('빠른 선택', () => {
  const now = (time: string) => ({ date: '2026-12-07', time });
  it('10분 단위 올림', () => {
    expect(ceilTo10(61)).toBe(70);
    expect(ceilTo10(60)).toBe(60);
    expect(quickPick('now', now('15:03'))).toEqual({ date: '2026-12-07', time: '15:10' });
    expect(quickPick('now', now('15:10'))).toEqual({ date: '2026-12-07', time: '15:10' });
    expect(quickPick('plus30', now('15:03'))).toEqual({ date: '2026-12-07', time: '15:40' });
    expect(quickPick('plus60', now('15:51'))).toEqual({ date: '2026-12-07', time: '17:00' });
  });
  it('자정을 넘기면 다음 날로 간다', () => {
    expect(quickPick('now', now('23:55'))).toEqual({ date: '2026-12-08', time: '00:00' });
    expect(quickPick('plus30', now('23:45'))).toEqual({ date: '2026-12-08', time: '00:20' });
    expect(quickPick('plus60', now('23:30'))).toEqual({ date: '2026-12-08', time: '00:30' });
  });
  it('저녁은 오늘 19:00, 지났으면 내일 19:00', () => {
    expect(quickPick('evening', now('10:00'))).toEqual({ date: '2026-12-07', time: '19:00' });
    expect(quickPick('evening', now('18:59'))).toEqual({ date: '2026-12-07', time: '19:00' });
    expect(quickPick('evening', now('19:00'))).toEqual({ date: '2026-12-08', time: '19:00' });
    expect(quickPick('evening', now('21:30'))).toEqual({ date: '2026-12-08', time: '19:00' });
  });
  it('월말·연말 경계', () => {
    expect(quickPick('evening', { date: '2026-12-31', time: '20:00' }).date).toBe('2027-01-01');
  });
});

describe('종료 시간', () => {
  it('시작 + 길이', () => {
    expect(endOf({ date: '2026-12-07', time: '15:30' }, 60)).toEqual({ date: '2026-12-07', time: '16:30', nextDay: false });
    expect(endOf({ date: '2026-12-07', time: '15:15' }, 45)).toEqual({ date: '2026-12-07', time: '16:00', nextDay: false });
  });
  it('자정을 넘는다', () => {
    expect(endOf({ date: '2026-12-07', time: '23:30' }, 120)).toEqual({ date: '2026-12-08', time: '01:30', nextDay: true });
    expect(endOf({ date: '2026-12-31', time: '23:00' }, 60)).toEqual({ date: '2027-01-01', time: '00:00', nextDay: true });
  });
  it('addMinutes 음수', () => {
    expect(addMinutes('2026-12-07', '00:10', -30)).toMatchObject({ date: '2026-12-06', time: '23:40', dayOffset: -1 });
  });
  it('길이 라벨', () => {
    expect(formatDuration(30)).toBe('30분');
    expect(formatDuration(60)).toBe('1시간');
    expect(formatDuration(90)).toBe('1시간 30분');
    expect(formatDuration(180)).toBe('3시간');
  });
});
