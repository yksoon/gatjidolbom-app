import { dateKey } from './kst';
import { itemsForDate } from './schedule';
import { timeStatus } from './timeWindow';
import type { CheckinLog, ScheduleItem } from './types';

export interface TodayView {
  /** 아직 체크인하지 않은 일정 (시간순) */
  pending: ScheduleItem[];
  /** 오늘 남긴 체크인(일정 체크인 + 빠른 기록), 최신순 */
  doneLogs: CheckinLog[];
  /** '다음 순서' 포인트 배지를 받을 일정 id (시간순 첫 미완료. nowHHmm 이 있으면 시간 지난 항목은 건너뜀, 모두 지났으면 null) */
  nextId: string | null;
}

/** 해당 KST 날짜(key)에 체크인이 하나라도 있는 일정 id 집합. 오늘 화면과 알림 '완료' 액션이 같은 기준을 쓴다. */
export function completedItemIds(logs: CheckinLog[], key: string): Set<string> {
  const ids = new Set<string>();
  for (const l of logs) {
    if (l.schedule_item_id && dateKey(new Date(l.checked_at)) === key) ids.add(l.schedule_item_id);
  }
  return ids;
}

/** 오늘 화면용 분리: 미완료(시간순) / 완료(최신순) / 다음 순서 선정. */
export function splitToday(items: ScheduleItem[], logs: CheckinLog[], key: string, nowHHmm?: string): TodayView {
  const todayItems = itemsForDate(items, key);
  const todayLogs = logs.filter((l) => dateKey(new Date(l.checked_at)) === key);
  const doneItemIds = completedItemIds(todayLogs, key);
  const pending = todayItems.filter((i) => !doneItemIds.has(i.id));
  const doneLogs = [...todayLogs].sort((a, b) => b.checked_at.localeCompare(a.checked_at));
  return { pending, doneLogs, nextId: (nowHHmm ? pending.find((i) => timeStatus(i, nowHHmm) !== 'passed') : pending[0])?.id ?? null };
}
