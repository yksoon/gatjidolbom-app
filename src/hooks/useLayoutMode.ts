import { useWindowDimensions } from 'react-native';
import { layoutModeFor, type LayoutMode } from '@/theme/layout';

/** 현재 창 크기 기준 레이아웃 모드(반응형). */
export function useLayoutMode(): LayoutMode {
  const { width, height } = useWindowDimensions();
  return layoutModeFor(width, height);
}
