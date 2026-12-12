/** Asia/Seoul(UTC+9, DST 없음) 로컬 시각 유틸. 기기 타임존과 무관하게 동작한다. */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export interface KstParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  /** 0=일 .. 6=토 */
  dow: number;
}

export function kstParts(date: Date): KstParts {
  const s = new Date(date.getTime() + KST_OFFSET_MS);
  return {
    year: s.getUTCFullYear(),
    month: s.getUTCMonth() + 1,
    day: s.getUTCDate(),
    hour: s.getUTCHours(),
    minute: s.getUTCMinutes(),
    dow: s.getUTCDay(),
  };
}

export function makeKst(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - KST_OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' (KST) */
export function dateKey(date: Date): string {
  const p = kstParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function parseDateKey(key: string): { year: number; month: number; day: number } {
  const [y, m, d] = key.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function dowOfKey(key: string): number {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function addDaysKey(key: string, days: number): string {
  const { year, month, day } = parseDateKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function timeLabel(date: Date): string {
  const p = kstParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function atKey(key: string, hhmm: string): Date {
  const { year, month, day } = parseDateKey(key);
  const [h, m] = hhmm.split(':').map(Number);
  return makeKst(year, month, day, h, m);
}

export const DOW_LABEL = ['일', '월', '화', '수', '목', '금', '토'];

/** now 이후 첫 KST 자정(다음날 00:00 KST). 정확히 자정이면 그 다음 자정. */
export function nextKstMidnight(now: Date): Date {
  const next = parseDateKey(addDaysKey(dateKey(now), 1));
  return makeKst(next.year, next.month, next.day);
}
