import { create } from 'zustand';
import { getRepository } from '@/data';
import type { Snapshot, NewSchedule } from '@/data/repository';
import { saveWidgetState } from '@/native/widgetBridge';
import { clampWeight, resolveWeight } from '@/domain/weights';
import type { Category, PlanTier, Reaction, Role, WeightSlot } from '@/domain/types';

interface AppState extends Partial<Snapshot> {
  ready: boolean;
  error: string | null;
  repoKind: 'supabase' | 'local-mock';
  init(): Promise<void>;
  switchUser(userId: string): Promise<void>;
  checkIn(itemId: string, note?: string): Promise<void>;
  toggleReaction(logId: string, reaction: Reaction): Promise<void>;
  addSchedule(n: NewSchedule): Promise<void>;
  setScheduleActive(id: string, active: boolean): Promise<void>;
  adjustWeight(category: Category, slot: WeightSlot, delta: number): Promise<void>;
  setPlan(tier: PlanTier): Promise<void>;
  addMember(name: string, role: Role): Promise<string | null>;
  resetDemo(): Promise<void>;
}

export const useApp = create<AppState>((set, get) => {
  const repo = () => getRepository();
  const refresh = async () => {
    const snap = await repo().load();
    set({ ...snap, ready: true, error: null });
    void saveWidgetState(snap);
  };
  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) });
    }
  };
  return {
    ready: false,
    error: null,
    repoKind: 'local-mock',
    init: async () => {
      set({ repoKind: repo().kind });
      await guard(refresh);
    },
    switchUser: (userId) => guard(async () => { await repo().setCurrentUser(userId); await refresh(); }),
    checkIn: (itemId, note) =>
      guard(async () => {
        const { schedule, currentUserId } = get();
        const item = schedule?.find((i) => i.id === itemId);
        if (!item || !currentUserId) return;
        await repo().addCheckin({
          schedule_item_id: item.id,
          actor_user_id: currentUserId,
          category: item.category,
          note: note?.trim() ? note.trim() : null,
          at: new Date(),
        });
        await refresh();
      }),
    toggleReaction: (logId, reaction) =>
      guard(async () => {
        const { logs, currentUserId } = get();
        const log = logs?.find((l) => l.id === logId);
        // 리액션은 상대방의 기록에만 남길 수 있다. 같은 리액션을 다시 누르면 해제.
        if (!log || log.actor_user_id === currentUserId) return;
        await repo().setReaction(logId, log.reaction === reaction ? null : reaction);
        await refresh();
      }),
    addSchedule: (n) => guard(async () => { await repo().addSchedule(n); await refresh(); }),
    setScheduleActive: (id, a) => guard(async () => { await repo().setScheduleActive(id, a); await refresh(); }),
    adjustWeight: (category, slot, delta) =>
      guard(async () => {
        const { weights, currentUserId } = get();
        const next = clampWeight(resolveWeight(weights ?? [], category, slot) + delta);
        await repo().setWeight(category, slot, next, currentUserId ?? '');
        await refresh();
      }),
    setPlan: (tier) => guard(async () => { await repo().setPlan(tier); await refresh(); }),
    addMember: async (name, role) => {
      try {
        await repo().addMember(name, role);
        await refresh();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },
    resetDemo: () => guard(async () => { await repo().resetDemo(); await refresh(); }),
  };
});
