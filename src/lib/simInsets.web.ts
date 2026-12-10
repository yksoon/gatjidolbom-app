import { parseSimInsets, type SimInsets } from '@/lib/simInsetsParse';

/** 웹 캡처용: EXPO_PUBLIC_SIM_INSETS=1 로 export 한 번들에서만 URL ?simInsets= 를 읽는다. */
export function readSimInsets(): SimInsets | null {
  if (typeof window === 'undefined') return null;
  return parseSimInsets(process.env.EXPO_PUBLIC_SIM_INSETS, window.location.search);
}
