// 웹·미지원 환경용 스텁(no-op). 네이티브 구현은 quickActions.native.ts (modules/gatjidolbom-shortcuts).
import type { ShortcutItem } from '@/domain/quickActions';

export interface QuickActionsBridge {
  /** 네이티브 모듈이 있고 iOS/Android 일 때만 true. 모듈이 없는 바이너리(1.1.1 이하)·웹·Jest 는 false */
  available: boolean;
  setItems(items: ShortcutItem[]): Promise<void>;
  clear(): Promise<void>;
  /** 눌렀지만 처리하지 않은 바로가기 params(한 번만 반환) */
  consumePending(): Promise<Record<string, string> | null>;
  /** 실행 중 바로가기 신호를 구독. 해제 함수를 돌려준다 */
  subscribe(cb: () => void): () => void;
}

export const quickActionsBridge: QuickActionsBridge = {
  available: false,
  setItems: async () => undefined,
  clear: async () => undefined,
  consumePending: async () => null,
  subscribe: () => () => undefined,
};
