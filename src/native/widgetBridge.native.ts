import { Platform } from 'react-native';
import Native from '../../modules/gatjidolbom-widget';
import type { WidgetBridge } from './widgetBridge';

/** 위젯 실패는 앱 동작에 영향을 주지 않는다(모든 호출은 예외를 삼킨다). 토큰 값은 로그에 남기지 않는다. */
const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try { return await fn(); } catch { return fallback; }
};

export const widgetBridge: WidgetBridge = {
  available: !!Native && (Platform.OS === 'ios' || Platform.OS === 'android'),
  configure: (url, key) => safe(async () => { await Native?.configure(url, key); }, undefined),
  saveSnapshot: (json) => safe(async () => { await Native?.saveSnapshot(json); }, undefined),
  storeToken: (token) => safe(async () => { await Native?.storeToken(token); }, undefined),
  getTokenInfo: () => safe(async () => (Native ? await Native.getTokenInfo() : null), null),
  markTokenRegistered: (at) => safe(async () => { await Native?.markTokenRegistered(at); }, undefined),
  lastCompletionAt: () => safe(async () => (Native ? await Native.lastCompletionAt() : null), null),
  clearAll: () => safe(async () => { await Native?.clearAll(); }, undefined),
  reload: () => safe(async () => { await Native?.reload(); }, undefined),
};
