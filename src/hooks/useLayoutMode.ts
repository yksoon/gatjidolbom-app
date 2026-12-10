import { useEffect } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { logLayoutDiagnostics } from '@/lib/diagnostics';
import { RAIL_MIN_WIDTH, layoutModeFor, railModeFor, type LayoutMode } from '@/theme/layout';

export interface LayoutModeEx extends LayoutMode { rail: boolean; railWidth: number }

/** 현재 창 크기·insets 기준 레이아웃 모드(반응형). */
export function useLayoutMode(): LayoutModeEx {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const rail = railModeFor(insets, Platform.OS);
  return { ...layoutModeFor(width, height), rail, railWidth: rail ? Math.max(insets.right, RAIL_MIN_WIDTH) : 0 };
}

/** 창 크기·insets 변화 때 `[diag] layout` 로그(루트에서 1회만 호출). */
export function useLayoutDiagnostics(): void {
  const { width, height } = useWindowDimensions();
  const { top, right, bottom, left } = useSafeAreaInsets();
  const rail = railModeFor({ top, right, bottom, left }, Platform.OS);
  const split = layoutModeFor(width, height).split;
  useEffect(() => {
    logLayoutDiagnostics({ width, height, insets: { top, right, bottom, left }, rail, split });
  }, [width, height, top, right, bottom, left, rail, split]);
}
