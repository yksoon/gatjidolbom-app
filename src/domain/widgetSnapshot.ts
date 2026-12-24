// 홈 화면 위젯 스냅샷 v2 + '다음 돌봄' 선정 규칙 (순수 함수: 네이티브·스토어 import 없음).
// 네이티브(Swift·Kotlin)는 반복 규칙을 계산하지 않고, 앱이 미리 펼친 7일치 일정만 읽는다.
// pickWidgetNext 는 공용 테스트 벡터(src/__fixtures__/widgetPickVectors.json)로 Swift·Kotlin 구현과 맞춘다.
import { addDaysKey, dateKey, spaceTimeZone, zonedParts } from './kst';
import { itemsForDate } from './schedule';
import { windowEnd } from './timeWindow';
import { CATEGORY_EMOJI, type CheckinLog, type ScheduleItem } from './types';

export const WIDGET_SNAPSHOT_VERSION = 2;
export const WIDGET_DAYS = 7;
/** 끝난 지 이 시간(분) 이내의 미완료 일정은 위젯에서 아직 완료할 수 있다. 되돌릴 때는 이 상수 하나만 바꾼다(0 = 지난 일정 건너뜀). */
export const WIDGET_PASSED_GRACE_MINUTES = 60;
/** 이어서 목록 최대 개수 */
export const WIDGET_THEN_MAX = 3;

export interface WidgetItem {
  id: string;
  emoji: string;
  /** 'HH:mm' */
  start: string;
  /** 'HH:mm' | null(정시) */
  end: string | null;
  nextDay: boolean;
  title: string;
}
export interface WidgetDay {
  date: string;
  items: WidgetItem[];
  doneIds: string[];
}
export interface WidgetSnapshot {
  version: 2;
  /** 서버 조회·Realtime 반영 시각(ISO). 재저장 시각이 아니다. */
  loadedAt: string;
  timeZone: string;
  lang: string;
  meName: string;
  days: WidgetDay[];
}

const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** 일정이 끝나는 분(배타). 정시 일정은 시작 1분 뒤(시작한 그 분은 '지금'). 자정을 넘는 창은 1440 이상. */
export function itemEndMinute(i: Pick<WidgetItem, 'start' | 'end' | 'nextDay'>): number {
  if (!i.end) return toMin(i.start) + 1;
  return toMin(i.end) + (i.nextDay ? 1440 : 0);
}

export interface WidgetPick {
  /** 왼쪽(작은 위젯) 항목. 없으면 null */
  next: WidgetItem | null;
  /** '시간 지났어요' 표시 여부 */
  late: boolean;
  /** 이어서: next 를 뺀 지나지 않은 미완료 최대 3개 */
  then: WidgetItem[];
}

/** 미완료 중 ① 끝난 지 grace 분 이내(가장 이른 것) → ② 지나지 않은 첫 일정 → ③ 가장 최근에 지난 일정. ①③은 late. */
export function pickWidgetNext(
  items: WidgetItem[],
  doneIds: readonly string[],
  nowMinute: number,
  graceMinutes: number = WIDGET_PASSED_GRACE_MINUTES,
): WidgetPick {
  const done = new Set(doneIds);
  const pending = items.filter((i) => !done.has(i.id));
  const upcoming = pending.filter((i) => itemEndMinute(i) > nowMinute);
  const passed = pending.filter((i) => itemEndMinute(i) <= nowMinute);
  const recent = passed.filter((i) => nowMinute < itemEndMinute(i) + graceMinutes);
  let next: WidgetItem | null = null;
  let late = false;
  if (recent.length) { next = recent[0]; late = true; }
  else if (upcoming.length) next = upcoming[0];
  else if (passed.length) { next = passed[passed.length - 1]; late = true; }
  return { next, late, then: upcoming.filter((i) => i.id !== next?.id).slice(0, WIDGET_THEN_MAX) };
}

function widgetItem(i: ScheduleItem): WidgetItem {
  const e = windowEnd(i);
  return { id: i.id, emoji: CATEGORY_EMOJI[i.category] ?? CATEGORY_EMOJI.other, start: i.scheduled_time.slice(0, 5), end: e?.time ?? null, nextDay: e?.nextDay ?? false, title: i.title };
}

export interface WidgetSnapshotInput {
  schedule: ScheduleItem[];
  logs: CheckinLog[];
  meName: string;
  lang: string;
}

/** 오늘부터 7일을 미리 펼친다. 완료 목록은 오늘만 채운다(오늘 로그만 불러온 상태). */
export function buildWidgetSnapshot(input: WidgetSnapshotInput, loadedAt: Date, now: Date = new Date()): WidgetSnapshot {
  const today = dateKey(now);
  const doneToday = new Set<string>();
  for (const l of input.logs) if (l.schedule_item_id && dateKey(new Date(l.checked_at)) === today) doneToday.add(l.schedule_item_id);
  const days: WidgetDay[] = [];
  for (let n = 0; n < WIDGET_DAYS; n++) {
    const date = addDaysKey(today, n);
    const items = itemsForDate(input.schedule, date).map(widgetItem);
    days.push({ date, items, doneIds: n === 0 ? items.filter((i) => doneToday.has(i.id)).map((i) => i.id) : [] });
  }
  return { version: WIDGET_SNAPSHOT_VERSION, loadedAt: loadedAt.toISOString(), timeZone: spaceTimeZone(), lang: input.lang, meName: input.meName, days };
}

/** 같은 내용인지 비교하기 위한 키(loadedAt 제외). */
export function snapshotContentKey(s: WidgetSnapshot): string {
  const { loadedAt: _ignored, ...rest } = s;
  return JSON.stringify(rest);
}

/** 공간 시간대 기준 '지금'의 자정 이후 분. */
export function minuteOfDay(now: Date, zone: string = spaceTimeZone()): number {
  const p = zonedParts(now, zone);
  return p.hour * 60 + p.minute;
}

/** 오늘 일정 완료 수 / 전체 (빠른 기록 제외). */
export function todayProgress(day: WidgetDay | undefined): { done: number; total: number } {
  if (!day) return { done: 0, total: 0 };
  const done = new Set(day.doneIds);
  return { done: day.items.filter((i) => done.has(i.id)).length, total: day.items.length };
}
