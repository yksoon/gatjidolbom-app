import { t } from '@/i18n';
import { weekdayShortNames } from '@/i18n/format';

const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

/** 반복 요일(0=일..6=토)을 읽기 쉬운 문구로. 월요일 시작 순서. */
export function formatRecurrence(days: number[] | null | undefined): string {
  const set = new Set((days ?? []).filter((d) => d >= 0 && d <= 6));
  if (set.size === 0) return t('recurrence.none');
  if (set.size === 7) return t('recurrence.daily');
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return t('recurrence.weekdays');
  if (set.size === 2 && set.has(0) && set.has(6)) return t('recurrence.weekend');
  const names = weekdayShortNames();
  return MON_FIRST.filter((d) => set.has(d)).map((d) => names[d]).join(t('recurrence.join'));
}
