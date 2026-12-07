import { CATEGORIES, TIME_SLOTS } from './types';
import type { Category, CheckinLog, SpaceMember, TaskWeight, TimeSlot } from './types';
import { resolveWeight } from './weights';

/**
 * 설계 선택: 기여도는 기본적으로 "현재 합의 기준"(mode='current')으로 계산한다.
 * 즉 각 로그의 (category, time_slot)을 지금의 task_weights 로 다시 풀어서 합산하므로
 * 설정에서 가중치를 바꾸면 기여도 화면에 즉시 반영된다.
 * 체크인 시점의 값(applied_weight)은 스냅샷으로 보존되어 로그 배지에 표시되고,
 * mode='snapshot' 으로 "그때 기준" 계산도 할 수 있다.
 */
export type ContributionMode = 'current' | 'snapshot';

export interface MemberShare {
  userId: string;
  name: string;
  weightSum: number;
  count: number;
  percent: number;
}
export interface BucketShare<K extends string> {
  key: K;
  total: number;
  /** 전체 돌봄 중 이 구간이 차지하는 비율 */
  percent: number;
  /** 이 구간 안에서의 구성원별 분담 비율 */
  byMember: { userId: string; percent: number; count: number }[];
}
export interface ContributionResult {
  mode: ContributionMode;
  total: number;
  count: number;
  members: MemberShare[]; // 구성원 고정 순서 (점수순 정렬 금지)
  bySlot: BucketShare<TimeSlot>[];
  byCategory: BucketShare<Category>[];
}

/** 합이 정확히 100이 되도록 정수 % 배분 (최대 잔여법) */
export function toPercents(values: number[]): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / sum) * 100);
  const floor = raw.map(Math.floor);
  let rest = 100 - floor.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (const o of order) {
    if (rest <= 0) break;
    floor[o.i] += 1;
    rest -= 1;
  }
  return floor;
}

export function logWeight(
  log: CheckinLog,
  weights: TaskWeight[],
  mode: ContributionMode,
): number {
  return mode === 'snapshot' ? log.applied_weight : resolveWeight(weights, log.category, log.time_slot);
}

export function computeContribution(
  logs: CheckinLog[],
  members: SpaceMember[],
  weights: TaskWeight[],
  mode: ContributionMode = 'current',
): ContributionResult {
  const sumBy = new Map<string, number>();
  const cntBy = new Map<string, number>();
  const slotMember = new Map<string, number>();
  const catMember = new Map<string, number>();
  const slotCount = new Map<string, number>();
  const catCount = new Map<string, number>();
  let total = 0;
  for (const log of logs) {
    const w = logWeight(log, weights, mode);
    total += w;
    sumBy.set(log.actor_user_id, (sumBy.get(log.actor_user_id) ?? 0) + w);
    cntBy.set(log.actor_user_id, (cntBy.get(log.actor_user_id) ?? 0) + 1);
    const sk = `${log.time_slot}|${log.actor_user_id}`;
    const ck = `${log.category}|${log.actor_user_id}`;
    slotMember.set(sk, (slotMember.get(sk) ?? 0) + w);
    catMember.set(ck, (catMember.get(ck) ?? 0) + w);
    slotCount.set(sk, (slotCount.get(sk) ?? 0) + 1);
    catCount.set(ck, (catCount.get(ck) ?? 0) + 1);
  }
  const sums = members.map((m) => sumBy.get(m.user_id) ?? 0);
  const pcts = toPercents(sums);
  const memberShares: MemberShare[] = members.map((m, i) => ({
    userId: m.user_id,
    name: m.display_name,
    weightSum: Math.round(sums[i] * 100) / 100,
    count: cntBy.get(m.user_id) ?? 0,
    percent: pcts[i],
  }));

  const bucket = <K extends string>(keys: K[], map: Map<string, number>, counts: Map<string, number>): BucketShare<K>[] => {
    const totals = keys.map((k) => members.reduce((a, m) => a + (map.get(`${k}|${m.user_id}`) ?? 0), 0));
    const keyPct = toPercents(totals);
    return keys.map((k, i) => ({
      key: k,
      total: Math.round(totals[i] * 100) / 100,
      percent: keyPct[i],
      byMember: (() => {
        const vals = members.map((m) => map.get(`${k}|${m.user_id}`) ?? 0);
        const p = toPercents(vals);
        return members.map((m, j) => ({ userId: m.user_id, percent: p[j], count: counts.get(`${k}|${m.user_id}`) ?? 0 }));
      })(),
    }));
  };

  return {
    mode,
    total: Math.round(total * 100) / 100,
    count: logs.length,
    members: memberShares,
    bySlot: bucket(TIME_SLOTS, slotMember, slotCount),
    byCategory: bucket(CATEGORIES, catMember, catCount),
  };
}
