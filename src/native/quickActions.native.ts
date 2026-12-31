import { Platform } from 'react-native';
import Native from '../../modules/gatjidolbom-shortcuts';
import type { ShortcutItem } from '@/domain/quickActions';
import type { QuickActionsBridge } from './quickActions';

/** 바로가기 실패는 앱 동작에 영향을 주지 않는다(모든 호출은 예외를 삼킨다). */
const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try { return await fn(); } catch { return fallback; }
};

export const quickActionsBridge: QuickActionsBridge = {
  available: !!Native && (Platform.OS === 'ios' || Platform.OS === 'android'),
  setItems: (items: ShortcutItem[]) =>
    safe(async () => { await Native?.setItems(items.map((i) => ({ id: i.id, title: i.title, subtitle: i.subtitle, params: i.params }))); }, undefined),
  clear: () => safe(async () => { await Native?.clear(); }, undefined),
  consumePending: () => safe(async () => (Native ? await Native.consumePending() : null), null),
  subscribe: (cb) => {
    try {
      const sub = Native?.addListener('onShortcut', cb);
      return () => { try { sub?.remove(); } catch { /* 무시 */ } };
    } catch {
      return () => undefined;
    }
  },
};
