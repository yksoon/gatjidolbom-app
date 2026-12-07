import type { Category, TaskWeight, WeightSlot } from './types';

export const WEIGHT_MIN = 0.5;
export const WEIGHT_MAX = 3.0;
export const WEIGHT_STEP = 0.1;

/** 우선순위: (category, slot) 정확 매칭 -> (category, 'all') -> 1.00 */
export function resolveWeight(
  weights: Pick<TaskWeight, 'category' | 'time_slot' | 'weight'>[],
  category: Category,
  slot: WeightSlot,
): number {
  const exact = weights.find((w) => w.category === category && w.time_slot === slot);
  if (exact) return exact.weight;
  const all = weights.find((w) => w.category === category && w.time_slot === 'all');
  if (all) return all.weight;
  return 1.0;
}

export function clampWeight(v: number): number {
  const stepped = Math.round(v * 10) / 10;
  return Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, stepped));
}
