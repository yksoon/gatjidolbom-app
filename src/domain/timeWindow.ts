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
