import { currentLocale, t } from '@/i18n';
import type { ContributionResult } from './contribution';
import type { Category, TimeSlot } from './types';


function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}
const gwa = (w: string) => (hasBatchim(w) ? '과' : '와');

/**
 * 한 줄 인사이트: 기간 내 가중 비중이 큰 시간대·카테고리를 서술한다.
 * 누가 더 했는지(승패·순위)는 말하지 않고 "어떤 돌봄에 마음이 모였는지"만 말한다.
 */
export function buildInsight(c: ContributionResult, periodLabel = t('insight.thisWeek')): string {
  if (c.count === 0) return t('insight.empty');
  const topSlot = c.bySlot.reduce((a, b) => (b.percent > a.percent ? b : a));
  const topCat = c.byCategory.reduce((a, b) => (b.percent > a.percent ? b : a));
  const slotPhrase = t(`insight.slot_${topSlot.key satisfies TimeSlot}`);
  const cat = t(`insight.cat_${topCat.key satisfies Category}`);
  const slot = currentLocale() === 'ko' ? `${slotPhrase}${gwa(slotPhrase)}` : slotPhrase;
  return t('insight.line', { period: periodLabel, slot, cat });
}
