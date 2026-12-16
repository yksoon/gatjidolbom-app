import { currentLocale, t } from '@/i18n';
import { dateKey, makeKst, parseDateKey } from './kst';
import type { CareSpace } from './types';

export type BabyDays = { kind: 'after'; day: number } | { kind: 'before'; daysLeft: number };

/** 'YYYY-MM-DD' / 'YYYYMMDD' / 'YYYY.MM.DD' -> 'YYYY-MM-DD'. 빈 문자열은 value:null(지우기). */
export function parseBirthInput(input: string, todayKey: string = dateKey(new Date())): { value: string | null; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) return { value: null };
  const m = /^(\d{4})[-.]?(\d{2})[-.]?(\d{2})$/.exec(trimmed);
  if (!m) return { value: null, error: t('babyDays.errFormat') };
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return { value: null, error: t('babyDays.errInvalid') };
  const key = `${m[1]}-${m[2]}-${m[3]}`;
  if (y < 2000) return { value: null, error: t('babyDays.errOld') };
  if (dayDiff(todayKey, key) > 300) return { value: null, error: t('babyDays.errFuture') };
  return { value: key };
}

function dayNumber(key: string): number {
  const { year, month, day } = parseDateKey(key);
  return Math.round(makeKst(year, month, day).getTime() / 86400000);
}
function dayDiff(fromKey: string, toKey: string): number { return dayNumber(toKey) - dayNumber(fromKey); }

/** 출생일 = 1일째. 미래면 D-N. */
export function babyDays(birthKey: string, todayKey: string): BabyDays {
  const diff = dayDiff(birthKey, todayKey);
  return diff >= 0 ? { kind: 'after', day: diff + 1 } : { kind: 'before', daysLeft: -diff };
}

/** 호칭형 이름: 한글 받침 있으면 '이'를 붙임(하린→하린이). 그 외는 그대로. */
function callName(name: string): string {
  const n = name.trim();
  const c = n.slice(-1).charCodeAt(0);
  const hasFinal = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return hasFinal ? `${n}이` : n;
}

/** 이름 뒤 와 (받침 있는 한글 이름은 '하린이와', 그 외 '서아와'). */
export function withJosa(name: string, _pair: '와/과' = '와/과'): string {
  return `${callName(name)}와`;
}

function withEul(name: string): string {
  return `${callName(name)}를`;
}

/** 출생일의 '일'을 기준으로 m개월 뒤 날짜(그 달 말일로 보정, 연쇄 보정 없음). */
export function addMonthsClamped(birthKey: string, m: number): string {
  const { year, month, day } = parseDateKey(birthKey);
  const total = year * 12 + (month - 1) + m;
  const y = Math.floor(total / 12);
  const mo = (total % 12) + 1;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(y, 4)}-${pad(mo)}-${pad(Math.min(day, last))}`;
}

/** 출생일=1일째(day), 채운 달력 개월(months), 그 이후 지난 일수(rest, 0부터). 미래면 호출하지 않는다. */
export function babyAge(birthKey: string, todayKey: string): { day: number; months: number; rest: number } {
  const day = dayDiff(birthKey, todayKey) + 1;
  let months = Math.max(0, Math.floor((day - 1) / 31));
  while (addMonthsClamped(birthKey, months + 1) <= todayKey) months++;
  while (months > 0 && addMonthsClamped(birthKey, months) > todayKey) months--;
  return { day, months, rest: dayDiff(addMonthsClamped(birthKey, months), todayKey) };
}

export interface BabyMessage { text: string; sub: string | null; highlight: boolean }
const SUB_COUNT = 4;

/** 오늘 탭 만난 날 문구. 생일 미입력이면 null. 부부 공동 주어, 비교·순위 표현 없음. */
export function babyMessage(space: Pick<CareSpace, 'baby_name' | 'baby_birth_date'>, todayKey: string): BabyMessage | null {
  if (!space.baby_birth_date) return null;
  const rawName = space.baby_name?.trim();
  const name = rawName || t('babyDays.defaultName');
  const ko = currentLocale() === 'ko';
  const r = babyDays(space.baby_birth_date, todayKey);
  if (r.kind === 'before') return { text: t('babyDays.before', { who: ko ? withEul(name) : name, n: r.daysLeft }), sub: null, highlight: false };
  const { day, months, rest } = babyAge(space.baby_birth_date, todayKey);
  const anniversary = months >= 12 && months % 12 === 0 && rest === 0;
  if (day % 100 === 0 || anniversary) {
    const text = day % 100 === 0 ? t('babyDays.celebrateDays', { day }) : t('babyDays.celebrateYears', { count: months / 12 });
    return { text, sub: null, highlight: true };
  }
  const sub = t(`babyDays.sub_${day % SUB_COUNT}`);
  const who = ko ? withJosa(name) : name;
  if (months === 0) return { text: t('babyDays.daysOnly', { who, day }), sub, highlight: false };
  if (rest === 0) return { text: t('babyDays.exactMonths', { who, count: months, day }), sub, highlight: false };
  return { text: t('babyDays.monthsRest', { who, count: months, rest: rest + 1, day }), sub, highlight: false };
}
