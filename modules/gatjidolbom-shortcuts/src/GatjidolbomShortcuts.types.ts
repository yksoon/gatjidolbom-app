export interface NativeShortcutItem {
  id: string;
  title: string;
  subtitle?: string;
  /** 문자열만(iOS userInfo · Android intent extras). 일정 제목 등 개인 정보는 title/subtitle 에만 들어간다. */
  params: Record<string, string>;
}

export type ShortcutParams = Record<string, string>;

export type GatjidolbomShortcutsEvents = {
  /** 앱이 켜져 있는 동안 바로가기를 눌렀다는 신호(내용 없음). 내용은 consumePending() 으로 한 번만 가져간다. */
  onShortcut: () => void;
};

/** 앱 아이콘 길게 누르기 바로가기 브리지(iOS Quick Actions · Android 동적 바로가기). */
export interface GatjidolbomShortcutsNativeModule {
  /** 기존 바로가기를 이 목록으로 교체(최대 2개만 쓴다) */
  setItems(items: NativeShortcutItem[]): Promise<void>;
  /** 바로가기와 대기 중인 액션을 모두 지운다 */
  clear(): Promise<void>;
  /** 눌렀지만 아직 처리하지 않은 바로가기의 params. 한 번 가져가면 비워진다(앱 종료 상태에서 눌러도 유실·중복 없음). */
  consumePending(): Promise<ShortcutParams | null>;
  addListener(eventName: 'onShortcut', listener: () => void): { remove(): void };
}
