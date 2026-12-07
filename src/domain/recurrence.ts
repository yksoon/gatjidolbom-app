const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ['일', '월', '화', '수', '목', '금', '토'];

/** 반복 요일(0=일..6=토)을 읽기 쉬운 한글로. 월요일 시작 순서. */
export function formatRecurrence(days: number[] | null | undefined): string {
  const set = new Set((days ?? []).filter((d) => d >= 0 && d <= 6));
  if (set.size === 0) return '반복 없음';
  if (set.size === 7) return '매일';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return '평일(월~금)';
  if (set.size === 2 && set.has(0) && set.has(6)) return '주말';
  return MON_FIRST.filter((d) => set.has(d)).map((d) => NAMES[d]).join('·');
}
