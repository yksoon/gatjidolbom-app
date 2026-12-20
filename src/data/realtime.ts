import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { CareSpace, CheckinLog, ScheduleItem, SpaceMember, TaskWeight } from '@/domain/types';
import { compareScheduleItems } from '@/domain/schedule';
import type { Snapshot } from './repository';

export type RtTable = 'checkin_logs' | 'task_weights' | 'schedule_items' | 'space_members' | 'care_spaces';
export interface RtEvent {
  table: RtTable | string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: Record<string, unknown> | null;
  old: Record<string, unknown> | null;
}

type Row = Record<string, unknown>;

const normSchedule = (r: Row) => ({ ...r, scheduled_time: String(r.scheduled_time ?? '').slice(0, 5), window_minutes: r.window_minutes ?? null }) as unknown as ScheduleItem;
const normWeight = (r: Row) => ({ ...r, weight: Number(r.weight) }) as unknown as TaskWeight;
const normLog = (r: Row) => ({ ...r, with_user_ids: (r.with_user_ids as string[] | null) ?? [], applied_weight: Number(r.applied_weight) }) as unknown as CheckinLog;

function upsert<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i < 0) return [...list, row];
  const next = list.slice();
  next[i] = { ...list[i], ...row };
  return next;
}
const remove = <T extends { id: string }>(list: T[], id: unknown): T[] => list.filter((x) => x.id !== id);

/**
 * Realtime 이벤트 하나를 현재 스냅샷에 반영한 "변경분(patch)"을 돌려준다. 순수 함수.
 * 같은 이벤트가 두 번 와도(내 액션 후 refresh + 이벤트) 결과가 같다(멱등).
 * 처리할 게 없으면 빈 객체.
 */
export function applyRealtimeEvent(state: Partial<Snapshot>, e: RtEvent): Partial<Snapshot> {
  const del = e.eventType === 'DELETE';
  const row = (del ? e.old : e.new) as Row | null;
  if (!row) return {};
  switch (e.table) {
    case 'checkin_logs': {
      const logs = state.logs ?? [];
      if (del) return { logs: remove(logs, row.id) };
      const next = upsert(logs, normLog(row));
      return { logs: next.sort((a, b) => a.checked_at.localeCompare(b.checked_at)) };
    }
    case 'schedule_items': {
      const items = state.schedule ?? [];
      if (del) return { schedule: remove(items, row.id) };
      return { schedule: upsert(items, normSchedule(row)).sort(compareScheduleItems) };
    }
    case 'task_weights': {
      const ws = state.weights ?? [];
      if (del) return { weights: remove(ws, row.id) };
      const w = normWeight(row);
      // (category,time_slot) 유니크: 다른 id 로 같은 키가 들어오면 교체
      return { weights: upsert(ws.filter((x) => x.id === w.id || !(x.category === w.category && x.time_slot === w.time_slot)), w) };
    }
    case 'space_members': {
      const ms = state.members ?? [];
      if (del) return { members: remove(ms, row.id) };
      return { members: upsert(ms, row as unknown as SpaceMember).sort((a, b) => a.joined_at.localeCompare(b.joined_at)) };
    }
    case 'care_spaces': {
      if (del || !state.space || state.space.id !== row.id) return {};
      return { space: { ...state.space, ...(row as unknown as CareSpace) } };
    }
    default:
      return {};
  }
}

/** 재연결 대기(ms): 1s, 2s, 4s ... 최대 30s */
export function backoffMs(attempt: number): number {
  return Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));
}

export interface RealtimeHandlers {
  onEvent(e: RtEvent): void;
  /** 끊겼다가 다시 연결됐을 때: 놓친 변경을 전체 재로드로 보정 */
  onResync(): void;
}

const TABLE_FILTERS: { table: RtTable; filter: (spaceId: string) => string }[] = [
  { table: 'checkin_logs', filter: (s) => `space_id=eq.${s}` },
  { table: 'task_weights', filter: (s) => `space_id=eq.${s}` },
  { table: 'schedule_items', filter: (s) => `space_id=eq.${s}` },
  { table: 'space_members', filter: (s) => `space_id=eq.${s}` },
  { table: 'care_spaces', filter: (s) => `id=eq.${s}` },
];

/** 현재 space_id 로 postgres_changes 를 구독한다. 끊기면 지수 백오프로 재구독. 반환 함수로 해제. */
export function startRealtime(client: SupabaseClient, spaceId: string, h: RealtimeHandlers): () => void {
  let stopped = false;
  let attempt = 0;
  let needResync = false;
  let channel: RealtimeChannel | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const drop = () => {
    if (channel) {
      const c = channel;
      channel = null;
      void client.removeChannel(c);
    }
  };
  const retry = () => {
    if (stopped || timer) return;
    needResync = true;
    drop();
    timer = setTimeout(() => {
      timer = null;
      open();
    }, backoffMs(attempt++));
  };
  const open = () => {
    if (stopped) return;
    const ch = client.channel(`space:${spaceId}:${Date.now()}`);
    for (const t of TABLE_FILTERS) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t.table, filter: t.filter(spaceId) }, (p) =>
        h.onEvent({ table: t.table, eventType: p.eventType, new: (p.new as Row) ?? null, old: (p.old as Row) ?? null }),
      );
    }
    channel = ch;
    ch.subscribe((status) => {
      if (stopped || channel !== ch) return;
      if (status === 'SUBSCRIBED') {
        attempt = 0;
        if (needResync) {
          needResync = false;
          h.onResync();
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        retry();
      }
    });
  };
  open();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    drop();
  };
}
