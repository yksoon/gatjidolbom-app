import { dateKey } from './kst';
import { itemsForDate } from './schedule';
import type { CheckinLog, ScheduleItem } from './types';

export interface TodayView {
  /** 아직 체크인하지 않은 일정 (시간순) */
  pending: ScheduleItem[];
  /** 오늘 남긴 체크인(일정 체크인 + 빠른 기록), 최신순 */
  doneLogs: CheckinLog[];
  /** '다음 순서' 포인트 배지를 받을 일정 id (시간순 첫 미완료) */
  nextId: string | null;
}

/** 오늘 화면용 분리: 미완료(시간순) / 완료(최신순) / 다음 순서 선정. */
export function splitToday(items: ScheduleItem[], logs: CheckinLog[], key: string): TodayView {
  const todayItems = itemsForDate(items, key);
  const todayLogs = logs.filter((l) => dateKey(new Date(l.checked_at)) === key);
  const doneItemIds = new Set(todayLogs.map((l) => l.schedule_item_id).filter(Boolean));
  const pending = todayItems.filter((i) => !doneItemIds.has(i.id));
  const doneLogs = [...todayLogs].sort((a, b) => b.checked_at.localeCompare(a.checked_at));
  return { pending, doneLogs, nextId: pending[0]?.id ?? null };
}
