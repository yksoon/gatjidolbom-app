import { splitToday } from './today';
import type { CheckinLog, ScheduleItem } from './types';

export const BADGE_MAX = 99;
export const BADGE_STEPS_MAX = 20;

export interface BadgeStep {
  at: string;
  count: number;
}

const hhmm = (t: string): string => (t ?? '').slice(0, 5);
const clamp = (n: number): number => (Number.isFinite(n) ? Math.min(BADGE_MAX, Math.max(0, Math.trunc(n))) : 0);

/**
 * 앱 아이콘 뱃지 = 시작 시각이 지났는데 아직 아무도 완료하지 않은 오늘 일정 수(자정까지 유지). 0..99.
 * nowHHmm 은 todayKey 와 같은 공간 시간대 기준 'HH:mm'. 정각(시작 시각 == 지금)은 포함한다.
 */
export function badgeCount(schedule: ScheduleItem[], logs: CheckinLog[], todayKey: string, nowHHmm: string): number {
  const n = splitToday(schedule, logs, todayKey).pending.filter((i) => hhmm(i.scheduled_time) <= nowHHmm).length;
  return clamp(n);
}

/** 아직 시작 전인 미완료 일정의 시작 시각마다 누적 예상 뱃지 값(같은 시각 병합, 최대 20개). */
export function badgeSteps(schedule: ScheduleItem[], logs: CheckinLog[], todayKey: string, nowHHmm: string): BadgeStep[] {
  const pending = splitToday(schedule, logs, todayKey).pending;
  let running = pending.filter((i) => hhmm(i.scheduled_time) <= nowHHmm).length;
  const future = pending.filter((i) => hhmm(i.scheduled_time) > nowHHmm).sort((a, b) => hhmm(a.scheduled_time).localeCompare(hhmm(b.scheduled_time)));
  const out: BadgeStep[] = [];
  for (const i of future) {
    running += 1;
    const at = hhmm(i.scheduled_time);
    const last = out[out.length - 1];
    if (last && last.at === at) last.count = clamp(running);
    else out.push({ at, count: clamp(running) });
  }
  return out.slice(0, BADGE_STEPS_MAX);
}
