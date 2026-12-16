import { currentLocale, t } from './index';
import { spaceTimeZone } from '@/domain/kst';

const BCP47: Record<string, string> = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', es: 'es-ES' };
const tag = () => BCP47[currentLocale()] ?? 'en-US';

/** 'YYYY-MM-DD' 키를 정오 UTC 로 바꿔 시간대 영향 없이 달력 날짜만 포맷한다. */
function keyDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

const fmt = (o: Intl.DateTimeFormatOptions, timeZone: string) => new Intl.DateTimeFormat(tag(), { ...o, timeZone });

/** 7월 5일 (토) / Jul 5 (Sat) */
export function formatDayWithDow(key: string): string {
  return fmt({ month: 'short', day: 'numeric', weekday: 'short' }, 'UTC').format(keyDate(key));
}

/** 7월 5일 / Jul 5 */
export function formatMonthDay(key: string): string {
  return fmt({ month: 'long', day: 'numeric' }, 'UTC').format(keyDate(key));
}

/** 2026년 7월 / July 2026 */
export function formatYearMonth(year: number, month: number): string {
  return fmt({ year: 'numeric', month: 'long' }, 'UTC').format(new Date(Date.UTC(year, month - 1, 1, 12)));
}

/** 일(0)~토(6) 짧은 요일 이름. */
export function weekdayShortNames(): string[] {
  return Array.from({ length: 7 }, (_, i) => t(`common.dow${i}`));
}

/** 'HH:mm' 시각 문자열을 로캘 표기로. en 은 12시간(3:30 PM), 그 외 24시간. */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const lang = currentLocale();
  return new Intl.DateTimeFormat(tag(), { hour: 'numeric', minute: '2-digit', hour12: lang === 'en', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1, h, m)));
}

/** 절대 시각을 공간 시간대 기준 시:분으로. */
export function formatSpaceTime(date: Date): string {
  const lang = currentLocale();
  return new Intl.DateTimeFormat(tag(), { hour: 'numeric', minute: '2-digit', hour12: lang === 'en', timeZone: spaceTimeZone() }).format(date);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat(tag()).format(n);
}

export function formatPercent(ratio: number): string {
  return new Intl.NumberFormat(tag(), { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}
