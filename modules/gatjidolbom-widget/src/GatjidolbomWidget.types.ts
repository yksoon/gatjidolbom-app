export interface WidgetTokenInfo {
  /** 토큰의 SHA-256(hex 64자). 원문은 JS 로 돌려주지 않는다. */
  hash: string;
  /** 서버 등록 성공 시각(ms). 아직 등록 전이면 null */
  registeredAt: number | null;
}

/** 네이티브(iOS·Android) 위젯 브리지. 모든 값은 앱 샌드박스(App Group·noBackupFilesDir) 안에만 저장된다. */
export interface GatjidolbomWidgetNativeModule {
  /** Supabase URL·publishable 키를 위젯이 RPC 호출에 쓰도록 저장(네이티브 하드코딩 금지) */
  configure(supabaseUrl: string, publishableKey: string): Promise<void>;
  saveSnapshot(json: string): Promise<void>;
  /** 토큰 원문 저장(iOS Keychain / Android Keystore 암호화). 이전 값은 교체되고 등록 시각은 초기화된다. */
  storeToken(token: string): Promise<void>;
  getTokenInfo(): Promise<WidgetTokenInfo | null>;
  markTokenRegistered(atMs: number): Promise<void>;
  /** 위젯이 가장 최근에 성공시킨 완료(ok/already) 시각(ms) 또는 null */
  lastCompletionAt(): Promise<number | null>;
  /** 스냅샷·서버 완료 캐시·토큰을 모두 지우고 위젯을 새로 그린다 */
  clearAll(): Promise<void>;
  reload(): Promise<void>;
}
