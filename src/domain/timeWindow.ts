import { endOf } from './timePicker';
import type { ScheduleItem } from './types';
import { t } from '@/i18n';

type Windowed = Pick<ScheduleItem, 'scheduled_time'> & { window_minutes?: number | null };

const DUMMY_DATE = '2000-01-01';

/** 창의 끝 시각. 창이 없으면(null·0) null. 자정을 넘으면 nextDay. */
export function windowEnd(item: Windowed): { time: string; nextDay: boolean } | null {
  const w = item.window_minutes;
  if (!w || w <= 0) return null;
  const e = endOf({ date: DUMMY_DATE, time: item.scheduled_time }, w);
  return { time: e.time, nextDay: e.nextDay };
}

/** 화면 표기. 창이 있으면 '13:00~14:00 사이', 없으면 시작 시각 그대로. */
export function formatWindow(item: Windowed): string {
  const e = windowEnd(item);
  if (!e) return item.scheduled_time;
  return t(e.nextDay ? 'schedule.windowRangeNextDay' : 'schedule.windowRange', { start: item.scheduled_time, end: e.time });
}

/** 지금('HH:mm', 공간 시간대)이 창 안인지. 시작 ≤ now < 끝. 자정을 넘기면 now ≥ 시작 또는 now < 끝. 창이 없으면 false. */
export function isInWindow(item: Windowed, nowHHmm: string): boolean {
  const e = windowEnd(item);
  if (!e) return false;
  const start = item.scheduled_time;
  return e.nextDay ? nowHHmm >= start || nowHHmm < e.time : nowHHmm >= start && nowHHmm < e.time;
}

export type TimeStatus = 'upcoming' | 'now' | 'passed';

/** 오늘 회차의 시간 상태. 시작 전 upcoming / 창 안(창 없으면 시작 그 1분) now / 그 외 passed. 시작 ≤ now 인 수 == now + passed (badgeCount). */
export function timeStatus(item: Windowed, nowHHmm: string): TimeStatus {
  const s = item.scheduled_time.slice(0, 5);
  if (s > nowHHmm) return 'upcoming';
  if (windowEnd(item)) return isInWindow(item, nowHHmm) ? 'now' : 'passed';
  return s === nowHHmm ? 'now' : 'passed';
}
