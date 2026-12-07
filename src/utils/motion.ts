import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** 접근성 '동작 줄이기' 여부. 확인 전에는 null. */
export function useReduceMotion(): boolean | null {
  const [v, setV] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => AccessibilityInfo.isReduceMotionEnabled())
      .then((r) => alive && setV(!!r))
      .catch(() => alive && setV(false));
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (r: boolean) => alive && setV(!!r));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return v;
}

export const nativeDriver = Platform.OS !== 'web';
