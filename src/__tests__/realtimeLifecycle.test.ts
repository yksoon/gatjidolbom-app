import type { SupabaseClient } from '@supabase/supabase-js';
import { startRealtime } from '@/data/realtime';
import { BACKGROUND_GRACE_MS, createRealtimeLifecycle } from '@/lib/realtimeLifecycle';

/** 실제 startRealtime 위에 라이프사이클을 얹어 채널 개수·해제 횟수를 센다. */
function setup() {
  let open = 0;
  let created = 0;
  const removeChannel = jest.fn(() => { open--; });
  const client = {
    channel: jest.fn(() => {
      created++; open++;
      const api = { on: () => api, subscribe: () => api };
      return api;
    }),
    removeChannel,
  } as unknown as SupabaseClient;
  let stopFn: (() => void) | null = null;
  const start = jest.fn(() => { stopFn?.(); stopFn = startRealtime(client, 'sp1', { onEvent: jest.fn(), onResync: jest.fn() }); });
  const stop = jest.fn(() => { stopFn?.(); stopFn = null; });
  const refresh = jest.fn();
  start();
  start.mockClear();
  const lc = createRealtimeLifecycle({ start, stop, refresh });
  return { lc, start, stop, refresh, removeChannel, open: () => open, created: () => created };
}

describe('realtimeLifecycle', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('15초 안에 돌아오면 채널을 유지한다', () => {
    const t = setup();
    t.lc.onBackground();
    jest.advanceTimersByTime(BACKGROUND_GRACE_MS - 1);
    t.lc.onForeground();
    jest.advanceTimersByTime(60_000);
    expect(t.stop).not.toHaveBeenCalled();
    expect(t.removeChannel).not.toHaveBeenCalled();
    expect(t.open()).toBe(1);
    expect(t.refresh).not.toHaveBeenCalled();
  });

  it('15초가 지나면 채널을 정확히 1번 해제한다 (중복 background 무시)', () => {
    const t = setup();
    t.lc.onBackground();
    t.lc.onBackground();
    jest.advanceTimersByTime(BACKGROUND_GRACE_MS);
    expect(t.stop).toHaveBeenCalledTimes(1);
    expect(t.removeChannel).toHaveBeenCalledTimes(1);
    expect(t.open()).toBe(0);
  });

  it('복귀하면 재구독과 silent refresh 가 1회씩, 중복 채널 없음', () => {
    const t = setup();
    t.lc.onBackground();
    jest.advanceTimersByTime(BACKGROUND_GRACE_MS);
    t.lc.onForeground();
    t.lc.onForeground();
    expect(t.start).toHaveBeenCalledTimes(1);
    expect(t.refresh).toHaveBeenCalledTimes(1);
    expect(t.open()).toBe(1);
    expect(t.created()).toBe(2);
  });

  it('정리(dispose) 시 대기 타이머와 채널을 모두 정리하고 이후 이벤트를 무시한다', () => {
    const t = setup();
    t.lc.onBackground();
    t.lc.dispose();
    jest.advanceTimersByTime(BACKGROUND_GRACE_MS * 2);
    expect(t.open()).toBe(0);
    t.lc.onForeground();
    t.lc.onBackground();
    jest.advanceTimersByTime(BACKGROUND_GRACE_MS * 2);
    expect(t.start).not.toHaveBeenCalled();
    expect(t.refresh).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
