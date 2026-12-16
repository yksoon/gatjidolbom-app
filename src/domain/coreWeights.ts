import { t } from '@/i18n';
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
    get title() { return t('coreWeights.night_title'); },
    get range() { return t('coreWeights.night_range'); },
    defaultWeight: 1.5,
    targets: CATEGORIES.map((category) => ({ category, time_slot: 'night' as const })),
    get hint() { return t('coreWeights.night_hint'); },
  },
  {
    id: 'outing',
    get title() { return t('coreWeights.outing_title'); },
    get range() { return t('coreWeights.outing_range'); },
    defaultWeight: 1.3,
    targets: [{ category: 'outing', time_slot: 'all' }],
    get hint() { return t('coreWeights.outing_hint'); },
  },
  {
    id: 'medicine',
    get title() { return t('coreWeights.medicine_title'); },
    get range() { return t('coreWeights.medicine_range'); },
    defaultWeight: 1.2,
    targets: [{ category: 'medicine', time_slot: 'all' }],
    get hint() { return t('coreWeights.medicine_hint'); },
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
