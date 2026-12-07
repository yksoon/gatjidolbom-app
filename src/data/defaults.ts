import type { Category, WeightSlot } from '@/domain/types';

/** 야간 기본 1.5x, 외출(등·하원) 기본 1.3x, 투약·아플 때 기본 1.2x. 나머지는 1.0 (명시 행 없음 -> resolveWeight 가 1.00 반환). */
export const DEFAULT_WEIGHT_ROWS: { category: Category; time_slot: WeightSlot; weight: number }[] = [
  { category: 'feeding', time_slot: 'night', weight: 1.5 },
  { category: 'nap', time_slot: 'night', weight: 1.5 },
  { category: 'medicine', time_slot: 'night', weight: 1.5 },
  { category: 'hygiene', time_slot: 'night', weight: 1.5 },
  { category: 'other', time_slot: 'night', weight: 1.5 },
  { category: 'outing', time_slot: 'all', weight: 1.3 },
  { category: 'medicine', time_slot: 'all', weight: 1.2 },
];
