/** 시간 선택 UI 용 순수 계산. 저장 형식은 기존과 같은 'HH:mm'(24시간)·'YYYY-MM-DD'(KST) 이다. */
import { lazyLabels, t } from '@/i18n';
import { addDaysKey } from './kst';

export type Period = 'AM' | 'PM';
export interface Clock12 { period: Period; hour12: number; minute: number }
export interface DateTime { date: string; time: string }

const pad = (n: number) => String(n).padStart(2, '0');

export function parseHHmm(hhmm: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  const hour = m ? Math.min(23, Number(m[1])) : 9;
  const minute = m ? Math.min(59, Number(m[2])) : 0;
  return { hour, minute };
}

/** 24시간 -> 12시간. 0시=오전 12, 12시=오후 12. */
export function to12h(hhmm: string): Clock12 {
  const { hour, minute } = parseHHmm(hhmm);
  return { period: hour >= 12 ? 'PM' : 'AM', hour12: hour % 12 === 0 ? 12 : hour % 12, minute };
}

/** 12시간 -> 'HH:mm'. */
export function from12h(period: Period, hour12: number, minute: number): string {
  const base = hour12 % 12; // 12 -> 0
  const hour = period === 'PM' ? base + 12 : base;
  return `${pad(hour)}:${pad(minute)}`;
}

/** 12시간 표기(시간 선택 UI 와 동일): ko '오후 3:30' / en '3:30 PM' */
export function formatTimeKo(hhmm: string): string {
  const c = to12h(hhmm);
  return t('timePicker.clockFmt', { period: t(c.period === 'AM' ? 'timePicker.am' : 'timePicker.pm'), h: c.hour12, m: pad(c.minute) });
}

/** 분 칩(00..50) 중 가장 가까운 값. 55 이상은 50. */
export function nearestMinuteChip(minute: number): number {
  return Math.min(50, Math.round(minute / 10) * 10);
}

/** 총 분(0~) 을 10분 단위로 올림. */
export function ceilTo10(totalMinutes: number): number {
  return Math.ceil(totalMinutes / 10) * 10;
}

/** 날짜+시각에 분을 더한다. 자정을 넘으면 날짜가 넘어간다. 음수도 허용. */
export function addMinutes(date: string, hhmm: string, delta: number): DateTime & { dayOffset: number } {
  const { hour, minute } = parseHHmm(hhmm);
  const total = hour * 60 + minute + delta;
  const dayOffset = Math.floor(total / 1440);
  const rem = total - dayOffset * 1440;
  return { date: addDaysKey(date, dayOffset), time: `${pad(Math.floor(rem / 60))}:${pad(rem % 60)}`, dayOffset };
}

export type QuickKind = 'now' | 'plus30' | 'plus60' | 'evening';

export const QUICK_KINDS: QuickKind[] = ['now', 'plus30', 'plus60', 'evening'];
export const QUICK_LABEL: Record<QuickKind, string> = lazyLabels('timePicker', QUICK_KINDS);
export const EVENING_HHMM = '19:00';

/** 빠른 선택. now 는 오늘 날짜와 현재 시각(KST). 지금·N분 후는 10분 단위로 올림, 저녁은 오늘 19:00(지났으면 내일). */
export function quickPick(kind: QuickKind, now: DateTime): DateTime {
  const { hour, minute } = parseHHmm(now.time);
  const cur = hour * 60 + minute;
  if (kind === 'evening') {
    return cur >= 19 * 60 ? { date: addDaysKey(now.date, 1), time: EVENING_HHMM } : { date: now.date, time: EVENING_HHMM };
  }
  const delta = kind === 'now' ? 0 : kind === 'plus30' ? 30 : 60;
  const target = ceilTo10(cur + delta);
  const r = addMinutes(now.date, '00:00', target);
  return { date: r.date, time: r.time };
}

/** 길이 선택지(분). 칩 3개 + 확장 시트. */
export const DURATION_MAIN = [30, 60, 120] as const;
export const DURATION_MORE = [15, 45, 90, 180] as const;

export function formatDuration(min: number): string {
  if (min < 60) return t('timePicker.min', { n: min });
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r === 0 ? t('timePicker.hour', { n: h }) : t('timePicker.hourMin', { h, m: r });
}

/** 종료 = 시작 + 길이. 자정을 넘으면 nextDay. */
export function endOf(start: DateTime, durationMin: number): DateTime & { nextDay: boolean } {
  const r = addMinutes(start.date, start.time, durationMin);
  return { date: r.date, time: r.time, nextDay: r.dayOffset > 0 };
}
