/**
 * 자동 새로고침: 날짜(KST) 변경·포그라운드 복귀·포그라운드 주기(5분)에 조용히 재조회한다.
 * 순수 로직(의존성 주입)이며 네이티브 의존성 없음 (OTA 가능).
 */
import { AppState, Platform } from 'react-native';
import { addDaysKey, dateKey, makeKst, parseDateKey } from '@/domain/kst';

export const AUTO_REFRESH_INTERVAL_MS = 5 * 60_000;
export const AUTO_REFRESH_MIN_GAP_MS = 30_000;

export interface AutoRefreshDeps {
  refresh(): void | Promise<void>;
  now?: () => Date;
  intervalMs?: number;
  minGapMs?: number;
  onDayChange?(newKey: string): void;
}

export interface AutoRefresh {
  onForeground(): void;
  onBackground(): void;
  tick(): void;
  dispose(): void;
}

type Reason = 'day' | 'fg' | 'interval';

export function createAutoRefresh(deps: AutoRefreshDeps): AutoRefresh {
  const now = deps.now ?? (() => new Date());
  const intervalMs = deps.intervalMs ?? AUTO_REFRESH_INTERVAL_MS;
  const minGapMs = deps.minGapMs ?? AUTO_REFRESH_MIN_GAP_MS;
  let lastKey = dateKey(now());
  let lastAt = now().getTime();
  let inflight: Promise<void> | null = null;
  let fg = true;
  let disposed = false;
  let interval: ReturnType<typeof setInterval> | null = null;
  let midnightTimer: ReturnType<typeof setTimeout> | null = null;

  const run = (reason: Reason): Promise<void> | null => {
    if (inflight) return inflight;
    if (reason !== 'day' && now().getTime() - lastAt < minGapMs) return null;
    inflight = (async () => {
      try {
        await deps.refresh();
      } catch {
        // useApp guard 가 error 를 표시한다.
      } finally {
        lastAt = now().getTime();
        inflight = null;
      }
    })();
    return inflight;
  };

  /** 날짜가 바뀌었으면 true */
  const checkDay = (): boolean => {
    const k = dateKey(now());
    if (k === lastKey) return false;
    lastKey = k;
    deps.onDayChange?.(k);
    void run('day');
    return true;
  };

  const clearTimers = () => {
    if (interval) clearInterval(interval);
    if (midnightTimer) clearTimeout(midnightTimer);
    interval = null;
    midnightTimer = null;
  };

  const scheduleMidnight = () => {
    if (midnightTimer) clearTimeout(midnightTimer);
    const next = parseDateKey(addDaysKey(dateKey(now()), 1));
    const ms = Math.max(1000, makeKst(next.year, next.month, next.day).getTime() - now().getTime() + 1000);
    midnightTimer = setTimeout(() => {
      midnightTimer = null;
      if (disposed || !fg) return;
      checkDay();
      scheduleMidnight();
    }, ms);
  };

  const tick = () => {
    if (disposed || !fg) return;
    if (!checkDay()) void run('interval');
  };

  const startTimers = () => {
    clearTimers();
    interval = setInterval(tick, intervalMs);
    scheduleMidnight();
  };

  startTimers();

  return {
    onForeground() {
      if (disposed) return;
      fg = true;
      startTimers();
      if (!checkDay()) void run('fg');
    },
    onBackground() {
      if (disposed) return;
      fg = false;
      clearTimers();
    },
    tick,
    dispose() {
      disposed = true;
      fg = false;
      clearTimers();
    },
  };
}

type WebTarget = {
  addEventListener?: (t: string, f: () => void) => void;
  removeEventListener?: (t: string, f: () => void) => void;
};

/** AppState / visibilitychange·focus·online 을 자동 새로고침에 연결한다. 반환 함수로 모두 해제(dispose 포함). */
export function attachAutoRefresh(deps: AutoRefreshDeps): () => void {
  const ar = createAutoRefresh(deps);
  const sub = AppState.addEventListener('change', (st) => (st === 'active' ? ar.onForeground() : ar.onBackground()));
  const g = globalThis as unknown as { document?: WebTarget & { visibilityState?: string }; addEventListener?: WebTarget['addEventListener']; removeEventListener?: WebTarget['removeEventListener'] };
  const web = Platform.OS === 'web';
  const doc = web ? g.document : undefined;
  const visible = () => doc?.visibilityState !== 'hidden';
  const onVis = () => (visible() ? ar.onForeground() : ar.onBackground());
  const onFocus = () => {
    if (visible()) ar.onForeground();
  };
  if (web) {
    doc?.addEventListener?.('visibilitychange', onVis);
    g.addEventListener?.('focus', onFocus);
    g.addEventListener?.('online', onFocus);
  }
  return () => {
    sub.remove();
    if (web) {
      doc?.removeEventListener?.('visibilitychange', onVis);
      g.removeEventListener?.('focus', onFocus);
      g.removeEventListener?.('online', onFocus);
    }
    ar.dispose();
  };
}
