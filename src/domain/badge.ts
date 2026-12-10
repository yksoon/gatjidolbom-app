import { splitToday } from './today';
import type { CheckinLog, ScheduleItem } from './types';

export const BADGE_MAX = 99;

/** 앱 아이콘 뱃지 = 오늘 아직 완료하지 않은 일정 수 (오늘 탭 '할 일' 목록과 동일). 0..99. */
export function badgeCount(schedule: ScheduleItem[], logs: CheckinLog[], todayKey: string): number {
  const n = splitToday(schedule, logs, todayKey).pending.length;
  if (!Number.isFinite(n)) return 0;
  return Math.min(BADGE_MAX, Math.max(0, Math.trunc(n)));
}
