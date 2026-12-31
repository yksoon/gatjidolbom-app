// 앱 아이콘 길게 누르기(바로가기)에 올릴 일정 선정 + 네이티브 항목 변환 (순수 함수: 네이티브·스토어 import 없음).
// 오늘의 미완료만 대상. 내일 일정은 넣지 않는다.
import { dateKey } from './kst';
import { splitToday } from './today';
import { itemEndMinute, minuteOfDay } from './widgetSnapshot';
import { windowEnd } from './timeWindow';
import type { CheckinLog, ScheduleItem } from './types';

export const QUICK_ACTIONS_MAX = 2;
export const QUICK_ACTIONS_DEBOUNCE_MS = 500;
export const QUICK_ACTIONS_INTERVAL_MS = 60_000;

export interface QuickActionPick {
  itemId: string;
  /** 오늘 날짜 키(공간 시간대) */
  date: string;
  /** 'HH:mm' */
  start: string;
  title: string;
}

/** 지난 일정의 끝 기준(분, 배타). 진행 중인 창은 끝나기 전이라 '다가오는' 쪽이다. */
function endMinuteOf(i: ScheduleItem): number {
  const e = windowEnd(i);
  return itemEndMinute({ start: i.scheduled_time.slice(0, 5), end: e?.time ?? null, nextDay: e?.nextDay ?? false });
}

/**
 * 지난 것·다가오는 것이 모두 있으면 가장 최근에 지난 1개 + 가장 가까운 다가오는 1개(진행 중 포함).
 * 한쪽뿐이면 그쪽에서 가까운 최대 2개. 결과는 시작 시각 순. 0개면 빈 배열.
 */
export function pickQuickActions(schedule: ScheduleItem[], logs: CheckinLog[], now: Date = new Date(), max: number = QUICK_ACTIONS_MAX): QuickActionPick[] {
  const key = dateKey(now);
  const nowMin = minuteOfDay(now);
  const pending = splitToday(schedule, logs, key).pending; // 시간순 미완료
  const passed = pending.filter((i) => endMinuteOf(i) <= nowMin);
  const upcoming = pending.filter((i) => endMinuteOf(i) > nowMin);
  let chosen: ScheduleItem[];
  if (passed.length && upcoming.length) {
    const nPassed = Math.min(passed.length, Math.max(1, Math.floor(max / 2)));
    chosen = [...passed.slice(-nPassed), ...upcoming.slice(0, Math.max(0, max - nPassed))];
  } else if (passed.length) chosen = passed.slice(-max);
  else chosen = upcoming.slice(0, max);
  return chosen.slice(0, max).map((i) => ({ itemId: i.id, date: key, start: i.scheduled_time.slice(0, 5), title: i.title }));
}

export interface ShortcutItem {
  id: string;
  title: string;
  subtitle: string;
  /** 문자열만(iOS userInfo·Android extras 공통) */
  params: Record<string, string>;
}

export interface ShortcutLabels {
  title: (title: string) => string;
  subtitle: (time: string) => string;
}

export interface BuildContext {
  spaceId: string;
  userId: string;
}

/** 선정 결과 → 네이티브 항목. 같은 입력이면 항상 같은 배열(내용 비교로 갱신 생략). */
export function buildShortcutItems(picks: QuickActionPick[], ctx: BuildContext, labels: ShortcutLabels): ShortcutItem[] {
  return picks.map((p) => ({
    id: `done:${p.itemId}:${p.date}`,
    title: labels.title(p.title),
    subtitle: labels.subtitle(p.start),
    params: { itemId: p.itemId, date: p.date, spaceId: ctx.spaceId, userId: ctx.userId },
  }));
}

export function shortcutItemsKey(items: ShortcutItem[]): string {
  return JSON.stringify(items);
}
