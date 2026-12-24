// 웹·미지원 환경용 스텁. 네이티브 구현은 widgetBridge.native.ts (modules/gatjidolbom-widget).
import type { WidgetTokenInfo } from '../../modules/gatjidolbom-widget';

export interface WidgetBridge {
  available: boolean;
  configure(supabaseUrl: string, publishableKey: string): Promise<void>;
  saveSnapshot(json: string): Promise<void>;
  storeToken(token: string): Promise<void>;
  getTokenInfo(): Promise<WidgetTokenInfo | null>;
  markTokenRegistered(atMs: number): Promise<void>;
  lastCompletionAt(): Promise<number | null>;
  clearAll(): Promise<void>;
  reload(): Promise<void>;
}

export const widgetBridge: WidgetBridge = {
  available: false,
  configure: async () => undefined,
  saveSnapshot: async () => undefined,
  storeToken: async () => undefined,
  getTokenInfo: async () => null,
  markTokenRegistered: async () => undefined,
  lastCompletionAt: async () => null,
  clearAll: async () => undefined,
  reload: async () => undefined,
};
