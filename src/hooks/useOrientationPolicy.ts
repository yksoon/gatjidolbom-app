import { useEffect } from 'react';
import { applyOrientation } from '@/lib/orientationPolicy';
import { useLayoutMode } from '@/hooks/useLayoutMode';

/** 창 짧은 변이 충분히 크면 회전 허용, 아니면 세로 잠금. 루트에서 1회 장착. */
export function useOrientationPolicy(): void {
  const { allowRotate } = useLayoutMode();
  useEffect(() => { void applyOrientation(allowRotate); }, [allowRotate]);
}
