/**
 * 공간 시간대(IANA, 기본 Asia/Seoul) 기준 로컬 시각 유틸. 기기 타임존과 무관하게 동작한다.
 * 함수 이름(kstParts·makeKst·dateKey…)은 호출부 호환을 위해 유지하지만 기준은 현재 공간의 time_zone 이다.
 * 공간이 바뀌거나 불러와지면 useApp 이 setSpaceTimeZone 으로 갱신한다(DST 있는 지역도 Intl 로 처리).
 */
export const DEFAULT_SPACE_TIME_ZONE = 'Asia/Seoul';
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

let currentZone = DEFAULT_SPACE_TIME_ZONE;
const fmtCache = new Map<string, Intl.DateTimeFormat>();

/** IANA 시간대 이름으로 Intl 이 실제로 해석할 수 있는가. */
export function isValidTimeZone(zone: string | null | undefined): zone is string {
  if (!zone || zone.length > 64) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; }
}

/** 현재 공간 시간대 설정(잘못된 값·없음은 Asia/Seoul). */
export function setSpaceTimeZone(zone: string | null | undefined): void {
  currentZone = isValidTimeZone(zone) ? zone : DEFAULT_SPACE_TIME_ZONE;
}

export function spaceTimeZone(): string {
  return currentZone;
}

/** 기기 시간대(알 수 없으면 undefined). */
export function deviceTimeZone(): string | undefined {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; }
}

/** 기기 시간대가 공간 시간대와 다른가(다르면 안내를 보인다). 알 수 없으면 false. */
export function isDeviceOutsideSpaceZone(deviceZone: string | undefined = deviceTimeZone(), spaceZone: string = currentZone): boolean {
  if (!deviceZone) return false;
  return deviceZone !== spaceZone;
}

export interface KstParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  /** 0=일 .. 6=토 */
  dow: number;
}

const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** 임의 시간대의 로컬 시각 요소(Intl, DST 반영). */
export function zonedParts(date: Date, zone: string): KstParts {
  if (zone === 'Asia/Seoul') {
    const s = new Date(date.getTime() + KST_OFFSET_MS);
    return { year: s.getUTCFullYear(), month: s.getUTCMonth() + 1, day: s.getUTCDate(), hour: s.getUTCHours(), minute: s.getUTCMinutes(), dow: s.getUTCDay() };
  }
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
    fmtCache.set(zone, f);
  }
  const m: Record<string, string> = {};
  for (const p of f.formatToParts(date)) m[p.type] = p.value;
  return { year: Number(m.year), month: Number(m.month), day: Number(m.day), hour: Number(m.hour) % 24, minute: Number(m.minute), dow: DOW[m.weekday] ?? 0 };
}

/** 임의 시간대의 로컬 'y-m-d h:mi' 에 해당하는 절대 시각. DST 공백(존재하지 않는 시각)은 앞으로 밀리고, 겹침은 이른 쪽을 쓴다. */
export function makeZoned(zone: string, year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  if (zone === 'Asia/Seoul') return new Date(wall - KST_OFFSET_MS);
  const offsetAt = (ms: number) => {
    const p = zonedParts(new Date(ms), zone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 60000) * 60000;
  };
  let guess = wall - offsetAt(wall);
  guess = wall - offsetAt(guess);
  {
    // DST 공백(존재하지 않는 벽시계): 전환 전 오프셋을 적용해 앞으로 민다(02:30 -> 03:30).
    const p = zonedParts(new Date(guess), zone);
    if (p.hour !== hour || p.minute !== minute || p.day !== day) return new Date(wall - offsetAt(wall - 86400_000));
  }
  // 겹침(가을 DST 종료): 더 이른 쪽 후보가 같은 벽시계를 가리키면 그것을 쓴다.
  const alt = wall - offsetAt(guess - 3600_000);
  if (alt < guess) {
    const p = zonedParts(new Date(alt), zone);
    if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) return new Date(alt);
  }
  return new Date(guess);
}

export function kstParts(date: Date): KstParts {
  return zonedParts(date, currentZone);
}

export function makeKst(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  return makeZoned(currentZone, year, month, day, hour, minute);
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

/** now 이후 첫 공간 시간대 자정(다음날 00:00). 정확히 자정이면 그 다음 자정. */
export function nextKstMidnight(now: Date): Date {
  const next = parseDateKey(addDaysKey(dateKey(now), 1));
  return makeKst(next.year, next.month, next.day);
}
