import type { ContributionResult } from './contribution';
import type { Category, TimeSlot } from './types';

const SLOT_PHRASE: Record<TimeSlot, string> = {
  weekday_day: '평일 낮 돌봄',
  weekday_evening: '평일 저녁 돌봄',
  night: '야간·새벽 돌봄',
  weekend: '주말 돌봄',
};
const CATEGORY_PHRASE: Record<Category, string> = {
  feeding: '수유·식사',
  nap: '재우기',
  medicine: '투약·병원',
  outing: '등·하원 외출',
  hygiene: '위생·목욕',
  other: '기타 돌봄',
};

function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}
const gwa = (w: string) => (hasBatchim(w) ? '과' : '와');

/**
 * 한 줄 인사이트: 기간 내 가중 비중이 큰 시간대·카테고리를 서술한다.
 * 누가 더 했는지(승패·순위)는 말하지 않고 "어떤 돌봄에 마음이 모였는지"만 말한다.
 */
export function buildInsight(c: ContributionResult, periodLabel = '이번 주'): string {
  if (c.count === 0) return '아직 쌓인 기록이 없어요. 오늘부터 함께 천천히 채워 가요';
  const topSlot = c.bySlot.reduce((a, b) => (b.percent > a.percent ? b : a));
  const topCat = c.byCategory.reduce((a, b) => (b.percent > a.percent ? b : a));
  const slot = SLOT_PHRASE[topSlot.key];
  const cat = CATEGORY_PHRASE[topCat.key];
  return `${periodLabel}는 ${slot}${gwa(slot)} ${cat} 비중이 높았어요`;
}
