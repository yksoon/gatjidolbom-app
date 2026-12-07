/**
 * Realtime 라이프사이클: 백그라운드/hidden 이 15초 넘게 이어지면 채널을 해제해 접속 슬롯(무료 플랜 동시 200개)을 반납하고,
 * 포그라운드/online 로 돌아오면 즉시 재구독 + 조용한 1회 재조회(silent refresh)를 한다.
 * 네이티브 의존성 없음: react-native AppState, 웹 document/window 이벤트만 사용 (fingerprint 불변).
 */
import { AppState, Platform } from 'react-native';

export const BACKGROUND_GRACE_MS = 15_000;

export interface LifecycleDeps {
  /** 채널 구독 시작 (idempotent 해야 함: 내부에서 기존 채널을 먼저 정리) */
  start(): void | Promise<void>;
  /** 채널 해제 (idempotent) */
  stop(): void;
  /** 로딩 표시 없는 최신 데이터 1회 재조회 */
  refresh(): void | Promise<void>;
  graceMs?: number;
}

export interface RealtimeLifecycle {
  onBackground(): void;
  onForeground(): void;
  /** 로그아웃·세션 정리: 대기 타이머와 채널을 모두 정리하고 이후 이벤트는 무시 */
  dispose(): void;
  readonly suspended: boolean;
}

export function createRealtimeLifecycle(deps: LifecycleDeps): RealtimeLifecycle {
  const grace = deps.graceMs ?? BACKGROUND_GRACE_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let suspended = false;
  let disposed = false;
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    get suspended() {
      return suspended;
    },
    onBackground() {
      if (disposed || suspended || timer) return;
      timer = setTimeout(() => {
        timer = null;
        suspended = true;
        deps.stop();
      }, grace);
    },
    onForeground() {
      if (disposed) return;
      clear();
      if (!suspended) return; // 유예 안에 돌아옴: 연결 유지
      suspended = false;
      void deps.start();
      void deps.refresh();
    },
    dispose() {
      disposed = true;
      clear();
      suspended = false;
      deps.stop();
    },
  };
}

type WebTarget = {
  addEventListener?: (t: string, f: () => void) => void;
  removeEventListener?: (t: string, f: () => void) => void;
};

/** AppState / visibilitychange / online·offline 을 라이프사이클에 연결한다. 반환 함수로 모두 해제(dispose 포함). */
export function attachRealtimeLifecycle(deps: LifecycleDeps): () => void {
  const lc = createRealtimeLifecycle(deps);
  const sub = AppState.addEventListener('change', (st) => (st === 'active' ? lc.onForeground() : lc.onBackground()));
  const g = globalThis as unknown as { document?: WebTarget & { visibilityState?: string }; addEventListener?: WebTarget['addEventListener']; removeEventListener?: WebTarget['removeEventListener'] };
  const web = Platform.OS === 'web';
  const doc = web ? g.document : undefined;
  const visible = () => doc?.visibilityState !== 'hidden';
  const onVis = () => (visible() ? lc.onForeground() : lc.onBackground());
  const onOnline = () => {
    if (visible()) lc.onForeground();
  };
  const onOffline = () => lc.onBackground();
  if (web) {
    doc?.addEventListener?.('visibilitychange', onVis);
    g.addEventListener?.('online', onOnline);
    g.addEventListener?.('offline', onOffline);
  }
  return () => {
    sub.remove();
    if (web) {
      doc?.removeEventListener?.('visibilitychange', onVis);
      g.removeEventListener?.('online', onOnline);
      g.removeEventListener?.('offline', onOffline);
    }
    lc.dispose();
  };
}
