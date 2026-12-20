import type { SupabaseClient } from '@supabase/supabase-js';
import { startRealtime, type RtEvent } from '@/data/realtime';
import { useApp } from '@/store/useApp';

type Cb = (status: string) => void;

function fakeClient() {
  const channels: { handlers: Record<string, (p: unknown) => void>[]; status?: Cb; filters: string[] }[] = [];
  const removed: unknown[] = [];
  const client = {
    channel: jest.fn(() => {
      const c = { handlers: [] as Record<string, (p: unknown) => void>[], status: undefined as Cb | undefined, filters: [] as string[] };
      channels.push(c);
      const api = {
        on: (_t: string, cfg: { table: string; filter: string }, cb: (p: unknown) => void) => {
          c.filters.push(`${cfg.table}:${cfg.filter}`);
          c.handlers.push({ [cfg.table]: cb });
          return api;
        },
        subscribe: (cb: Cb) => {
          c.status = cb;
          return api;
        },
      };
      return api;
    }),
    removeChannel: jest.fn((c) => removed.push(c)),
  };
  return { client: client as unknown as SupabaseClient, channels, removed };
}

describe('startRealtime', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('space_id 필터로 4개 테이블을 구독하고 이벤트를 전달한다', () => {
    const { client, channels } = fakeClient();
    const events: RtEvent[] = [];
    startRealtime(client, 'sp1', { onEvent: (e) => events.push(e), onResync: jest.fn() });
    expect(channels[0].filters.sort()).toEqual(['care_spaces:id=eq.sp1', 'checkin_logs:space_id=eq.sp1', 'schedule_items:space_id=eq.sp1', 'space_members:space_id=eq.sp1']);
    channels[0].handlers[0].checkin_logs({ eventType: 'INSERT', new: { id: 'x' }, old: {} });
    expect(events[0]).toMatchObject({ table: 'checkin_logs', eventType: 'INSERT' });
  });

  it('끊기면 백오프 후 재구독하고 재연결 시 onResync', () => {
    const { client, channels } = fakeClient();
    const onResync = jest.fn();
    startRealtime(client, 'sp1', { onEvent: jest.fn(), onResync });
    channels[0].status?.('SUBSCRIBED');
    expect(onResync).not.toHaveBeenCalled();
    channels[0].status?.('CHANNEL_ERROR');
    expect(channels).toHaveLength(1);
    jest.advanceTimersByTime(1000);
    expect(channels).toHaveLength(2);
    channels[1].status?.('SUBSCRIBED');
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it('해제하면 채널을 제거하고 더 이상 재구독하지 않는다', () => {
    const { client, channels, removed } = fakeClient();
    const stop = startRealtime(client, 'sp1', { onEvent: jest.fn(), onResync: jest.fn() });
    channels[0].status?.('TIMED_OUT');
    stop();
    jest.advanceTimersByTime(60_000);
    expect(channels).toHaveLength(1);
    expect(removed.length).toBeGreaterThan(0);
  });
});

describe('useApp.applyRealtime', () => {
  it('이벤트를 스토어에 반영한다', () => {
    useApp.setState({ logs: [], logDays: { '2026-12-01': 'ready' } });
    useApp.getState().applyRealtime({
      table: 'checkin_logs', eventType: 'INSERT',
      new: { id: 'l1', space_id: 's', actor_user_id: 'u2', category: 'nap', time_slot: 'night', checked_at: '2026-12-01T00:00:00Z', applied_weight: '1.5', reaction: null, note: null, schedule_item_id: null },
      old: null,
    });
    expect(useApp.getState().logs).toHaveLength(1);
    expect(useApp.getState().logs?.[0]).not.toHaveProperty('applied_weight');
  });
});
