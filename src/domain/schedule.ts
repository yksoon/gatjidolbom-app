import { dateKey, dowOfKey } from './kst';
import type { CheckinLog, ScheduleItem } from './types';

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
    .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));
}

export function logsForItemOnDate(logs: CheckinLog[], itemId: string, key: string): CheckinLog[] {
  return logs.filter((l) => l.schedule_item_id === itemId && dateKey(new Date(l.checked_at)) === key);
}

export function completionRate(items: ScheduleItem[], logs: CheckinLog[], key: string) {
  const today = itemsForDate(items, key);
  const done = today.filter((i) => logsForItemOnDate(logs, i.id, key).length > 0).length;
  return { done, total: today.length, percent: today.length === 0 ? 0 : Math.round((done / today.length) * 100) };
}
