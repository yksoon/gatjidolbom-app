import { useMemo } from 'react';
import { compareScheduleItems } from '@/domain/schedule';
import type { ScheduleItem } from '@/domain/types';

export interface TodoSections {
  /** 반복 일정(사용 중), 시간순 */
  recurring: ScheduleItem[];
  /** 오늘 이후 날짜 지정 일정(사용 중), 날짜별 묶음 */
  upcoming: { date: string; items: ScheduleItem[] }[];
  /** 쉬는 중(is_active=false). 지난 날짜 지정 일정은 숨긴다. */
  resting: ScheduleItem[];
}

/** 할 일 탭 섹션 분류. 순수 함수(기록·완료 정보 없음). */
export function todoSections(schedule: ScheduleItem[], todayKey: string): TodoSections {
  const recurring: ScheduleItem[] = [];
  const byDate = new Map<string, ScheduleItem[]>();
  const resting: ScheduleItem[] = [];
  for (const it of schedule) {
    const isOneOff = it.schedule_type !== 'recurring';
    if (isOneOff && (!it.scheduled_date || it.scheduled_date < todayKey)) continue; // 지난 일정 숨김
    if (!it.is_active) { resting.push(it); continue; }
    if (!isOneOff) { recurring.push(it); continue; }
    const list = byDate.get(it.scheduled_date!) ?? [];
    list.push(it);
    byDate.set(it.scheduled_date!, list);
  }
  const upcoming = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items: items.sort(compareScheduleItems) }));
  return { recurring: recurring.sort(compareScheduleItems), upcoming, resting: resting.sort(compareScheduleItems) };
}

export function useTodoSections(schedule: ScheduleItem[] | undefined, todayKey: string): TodoSections {
  return useMemo(() => todoSections(schedule ?? [], todayKey), [schedule, todayKey]);
}
