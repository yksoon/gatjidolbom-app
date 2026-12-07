import { CATEGORIES, type Category, type WeightSlot } from './types';
import { clampWeight, resolveWeight } from './weights';

export type CoreWeightId = 'night' | 'outing' | 'medicine';

export interface CoreWeightRule {
  id: CoreWeightId;
  title: string;
  range: string;
  defaultWeight: number;
  /** 이 규칙이 task_weights 의 어느 행들을 바꾸는지 */
  targets: { category: Category; time_slot: WeightSlot }[];
  hint: string;
}

/** 핵심 가중치 3개 -> task_weights 행 매핑. 우선순위(정확 매칭 > all > 1.00) 때문에 night 값이 outing/medicine 의 all 값보다 먼저 적용된다. */
export const CORE_WEIGHT_RULES: CoreWeightRule[] = [
  {
    id: 'night',
    title: '야간·새벽 돌봄',
    range: '23:00 ~ 07:00',
    defaultWeight: 1.5,
    targets: CATEGORIES.map((category) => ({ category, time_slot: 'night' as const })),
    hint: '모든 돌봄에 적용돼요. 밤에 한 약·외출도 이 값을 먼저 따라요.',
  },
  {
    id: 'outing',
    title: '등·하원 및 병원 외출',
    range: '야간 외 시간',
    defaultWeight: 1.3,
    targets: [{ category: 'outing', time_slot: 'all' }],
    hint: '야간(23:00~07:00)에는 야간 값이 먼저 적용돼요.',
  },
  {
    id: 'medicine',
    title: '투약·아플 때 집중 케어',
    range: '야간 외 시간',
    defaultWeight: 1.2,
    targets: [{ category: 'medicine', time_slot: 'all' }],
    hint: '야간(23:00~07:00)에는 야간 값이 먼저 적용돼요.',
  },
];

export function coreRule(id: CoreWeightId): CoreWeightRule {
  return CORE_WEIGHT_RULES.find((r) => r.id === id)!;
}

/** 현재 task_weights 에서 핵심 규칙의 대표 값(첫 대상 행)을 읽는다. */
export function coreWeightValue(weights: { category: Category; time_slot: WeightSlot; weight: number }[], id: CoreWeightId): number {
  const t = coreRule(id).targets[0];
  return resolveWeight(weights, t.category, t.time_slot);
}

/** 핵심 규칙 값 변경을 task_weights 행(upsert 대상)으로 변환한다. */
export function coreWeightRows(id: CoreWeightId, value: number) {
  const v = clampWeight(value);
  return coreRule(id).targets.map((t) => ({ category: t.category, time_slot: t.time_slot, weight: v }));
}
