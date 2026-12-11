import { computeContribution } from './contribution';
import { dateKey } from './kst';
import { CATEGORY_LABEL, SLOT_LABEL } from './types';
import type { CheckinLog, SpaceMember, TaskWeight } from './types';

export interface MonthlySummary {
  month: string; // YYYY-MM
  count: number;
  text: string;
}

/** 월간 맥락 요약: 순위·승패 없이 "어떤 흐름이었는지"만 서술한다. */
export function monthlySummaries(logs: CheckinLog[], members: SpaceMember[], weights: TaskWeight[]): MonthlySummary[] {
  const groups = new Map<string, CheckinLog[]>();
  for (const l of logs) {
    const m = dateKey(new Date(l.checked_at)).slice(0, 7);
    groups.set(m, [...(groups.get(m) ?? []), l]);
  }
  return [...groups.keys()].sort().reverse().map((month) => {
    const ls = groups.get(month)!;
    const c = computeContribution(ls, members, weights, 'current');
    const topSlot = [...c.bySlot].sort((a, b) => b.percent - a.percent)[0];
    const topCat = [...c.byCategory].sort((a, b) => b.percent - a.percent)[0];
    const split = c.members.map((m) => `${m.name} ${m.percent}%`).join(' · ');
    const hugs = ls.filter((l) => l.reaction).length;
    return {
      month,
      count: ls.length,
      text: `함께 나눈 돌봄 ${ls.length}건 (${split}). ${SLOT_LABEL[topSlot.key]}에 돌봄이 가장 모였고, ${CATEGORY_LABEL[topCat.key]}이(가) 큰 비중이었어요. 서로 건넨 마음 ${hugs}번.${c.togetherCount > 0 ? ` 함께한 돌봄 ${c.togetherCount}건.` : ''}`,
    };
  });
}

/** 심층 추세: 주 단위 분담 비율 흐름 (최근 n주). */
export function weeklyTrend(logs: CheckinLog[], members: SpaceMember[], weights: TaskWeight[], now: Date, weeks = 8) {
  const out: { label: string; split: { userId: string; percent: number }[]; count: number }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = now.getTime() - w * 7 * 86400000;
    const start = end - 7 * 86400000;
    const ls = logs.filter((l) => {
      const t = new Date(l.checked_at).getTime();
      return t > start && t <= end;
    });
    const c = computeContribution(ls, members, weights, 'current');
    out.push({ label: w === 0 ? '이번 주' : `${w}주 전`, split: c.members.map((m) => ({ userId: m.userId, percent: m.percent })), count: ls.length });
  }
  return out;
}
