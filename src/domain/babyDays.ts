import { dateKey, makeKst, parseDateKey } from './kst';
import type { CareSpace } from './types';

export type BabyDays = { kind: 'after'; day: number } | { kind: 'before'; daysLeft: number };

/** 'YYYY-MM-DD' / 'YYYYMMDD' / 'YYYY.MM.DD' -> 'YYYY-MM-DD'. 빈 문자열은 value:null(지우기). */
export function parseBirthInput(input: string, todayKey: string = dateKey(new Date())): { value: string | null; error?: string } {
  const t = input.trim();
  if (!t) return { value: null };
  const m = /^(\d{4})[-.]?(\d{2})[-.]?(\d{2})$/.exec(t);
  if (!m) return { value: null, error: '날짜는 2025-03-14 처럼 적어 주세요' };
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return { value: null, error: '없는 날짜예요' };
  const key = `${m[1]}-${m[2]}-${m[3]}`;
  if (y < 2000) return { value: null, error: '2000년 이후 날짜를 적어 주세요' };
  if (dayDiff(todayKey, key) > 300) return { value: null, error: '너무 먼 미래 날짜예요' };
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

function isMilestone(day: number): boolean {
  return (day % 100 === 0) || (day > 1 && (day - 1) % 365 === 0 && day > 365);
}

export interface BabyMessage { text: string; sub: string | null; highlight: boolean }
const SUBS = ['오늘도 둘이 함께라 든든해요', '작은 하루가 차곡차곡 쌓이고 있어요', '함께 돌보는 시간이 아기에게 큰 힘이에요', '오늘도 수고 많았어요, 우리 가족'];

/** 오늘 탭 만난 날 문구. 생일 미입력이면 null. 부부 공동 주어, 비교·순위 표현 없음. */
export function babyMessage(space: Pick<CareSpace, 'baby_name' | 'baby_birth_date'>, todayKey: string): BabyMessage | null {
  if (!space.baby_birth_date) return null;
  const name = space.baby_name?.trim() || '우리 아기';
  const r = babyDays(space.baby_birth_date, todayKey);
  if (r.kind === 'before') return { text: `${withEul(name)} 만나기까지 D-${r.daysLeft}`, sub: null, highlight: false };
  if (isMilestone(r.day)) {
    const label = r.day % 100 === 0 ? `${r.day}일` : `${Math.round((r.day - 1) / 365)}년`;
    return { text: `오늘은 만난 지 ${label}, 함께 축하해요 🎉`, sub: null, highlight: true };
  }
  return { text: `🌱 ${withJosa(name)} 만난 지 ${r.day}일째`, sub: SUBS[r.day % SUBS.length], highlight: false };
}
