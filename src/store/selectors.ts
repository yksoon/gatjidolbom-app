import { getPlan } from '@/utils/plan';
import { useApp } from './useApp';
import { useMemo } from 'react';

/** 화면에서 플랜 정보가 필요하면 이 훅(-> utils/plan.getPlan)만 사용한다. */
export function usePlan() {
  const space = useApp((s) => s.space);
  return useMemo(() => getPlan(space), [space]);
}
