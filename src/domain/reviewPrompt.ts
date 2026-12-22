/** 스토어 별점 요청 판정(순수). 서로 다른 날 누적 기록 일수와 요청 이력만 본다. */
export const REVIEW_MIN_DAYS = 3;
export const REVIEW_MIN_INTERVAL_DAYS = 120;
export const REVIEW_KEEP_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 날짜 키 목록에서 오늘 키만 추가/제거한다. 중복 제거·정렬·최근 10개 유지. */
export function reconcileDays(days: readonly string[], today: string, hasOwnToday: boolean): string[] {
  const set = new Set(days.filter((d) => d !== today));
  if (hasOwnToday) set.add(today);
  return [...set].sort().slice(-REVIEW_KEEP_DAYS);
}

export interface ReviewInput {
  days: readonly string[];
  today: string;
  now: number;
  appVersion: string | null | undefined;
  lastRequestedAt: number | null;
  lastRequestedVersion: string | null;
  blocked: boolean;
}

export function shouldRequestReview(i: ReviewInput): boolean {
  if (i.blocked) return false;
  if (!i.appVersion) return false;
  if (i.lastRequestedVersion === i.appVersion) return false;
  const distinct = new Set([...i.days, i.today]);
  if (distinct.size < REVIEW_MIN_DAYS) return false;
  if (i.lastRequestedAt != null && i.now - i.lastRequestedAt < REVIEW_MIN_INTERVAL_DAYS * DAY_MS) return false;
  return true;
}
