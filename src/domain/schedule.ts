import { dateKey, dowOfKey } from './kst';
import type { CheckinLog, ScheduleItem } from './types';

type OrderKey = Pick<ScheduleItem, 'id' | 'title' | 'scheduled_time'> & { window_minutes?: number | null };

/** 일정 정렬: 시작 시각 → 단일 시각 먼저 → 먼저 끝나는 범위 먼저 → 제목 → id. */
export function compareScheduleItems(a: OrderKey, b: OrderKey): number {
  const t = a.scheduled_time.slice(0, 5).localeCompare(b.scheduled_time.slice(0, 5));
  if (t !== 0) return t;
  const wa = (a.window_minutes ?? 0) > 0 ? (a.window_minutes as number) : 0;
  const wb = (b.window_minutes ?? 0) > 0 ? (b.window_minutes as number) : 0;
  if (wa !== wb) return wa === 0 ? -1 : wb === 0 ? 1 : wa - wb;
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

/** 선택일에 해당하는 일정: recurring(요일 매칭) + one_off(날짜 일치). 시각순 정렬. */
export function itemsForDate(items: ScheduleItem[], key: string, includeInactive = false): ScheduleItem[] {
  const dow = dowOfKey(key);
  return items
    .filter((i) => (includeInactive ? true : i.is_active))
    .filter((i) =>
      i.schedule_type === 'recurring'
        ? (i.recurrence_days ?? []).includes(dow)
        : i.scheduled_date === key,
    )
    .sort(compareScheduleItems);
}

export function logsForItemOnDate(logs: CheckinLog[], itemId: string, key: string): CheckinLog[] {
  return logs.filter((l) => l.schedule_item_id === itemId && dateKey(new Date(l.checked_at)) === key);
}

export function completionRate(items: ScheduleItem[], logs: CheckinLog[], key: string) {
  const today = itemsForDate(items, key);
  const done = today.filter((i) => logsForItemOnDate(logs, i.id, key).length > 0).length;
  return { done, total: today.length, percent: today.length === 0 ? 0 : Math.round((done / today.length) * 100) };
}
