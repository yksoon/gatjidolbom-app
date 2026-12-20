import { create } from 'zustand';
import { getRepository } from '@/data';
import { applyRealtimeEvent, type RtEvent } from '@/data/realtime';
import type { Snapshot, NewSchedule, SchedulePatch } from '@/data/repository';
import { setSpaceTimeZone } from '@/domain/kst';
import { DUE_CONSENT_VERSION, mapDueConsentError } from '@/domain/dueConsent';
import { reportApiError } from '@/lib/sessionCheck';
import { saveWidgetState } from '@/native/widgetBridge';
import { clampWeight, resolveWeight } from '@/domain/weights';
import { coreWeightRows, coreWeightValue, type CoreWeightId } from '@/domain/coreWeights';
import { QUICK_LOG_OPTIONS, participantsOf } from '@/domain/checkin';
import type { Category, PlanTier, Reaction, Role, WeightSlot } from '@/domain/types';

interface AppState extends Partial<Snapshot> {
  ready: boolean;
  error: string | null;
  /** 당겨서 새로고침 중에만 true (자동 새로고침은 silent) */
  refreshing: boolean;
  repoKind: 'supabase' | 'local-mock';
  init(): Promise<void>;
  switchUser(userId: string): Promise<void>;
  checkIn(itemId: string, note?: string, withIds?: string[]): Promise<boolean>;
  undoCheckin(logId: string): Promise<void>;
  quickLog(optionKey: string, withIds?: string[]): Promise<void>;
  /** 함께한 사람 수정 (기록한 사람만) */
  setCheckinWith(logId: string, ids: string[]): Promise<void>;
  /** 함께 기록에서 본인만 빠지기 */
  leaveCheckin(logId: string): Promise<void>;
  updateSchedule(id: string, patch: SchedulePatch): Promise<void>;
  deleteSchedule(id: string): Promise<void>;
  updateSpaceName(name: string): Promise<void>;
  updateBaby(p: { name: string | null; birthDate: string | null }): Promise<void>;
  updateSpaceTimeZone(zone: string): Promise<void>;
  /** 출산 예정일 동의 기록/철회. 성공하면 null, 실패하면 사용자 언어 오류 문구를 돌려준다. */
  grantDueConsent(): Promise<string | null>;
  withdrawDueConsent(): Promise<string | null>;
  updateMemberName(userId: string, name: string): Promise<void>;
  adjustCoreWeight(id: CoreWeightId, delta: number): Promise<void>;
  toggleReaction(logId: string, reaction: Reaction): Promise<void>;
  addSchedule(n: NewSchedule): Promise<void>;
  setScheduleActive(id: string, active: boolean): Promise<void>;
  adjustWeight(category: Category, slot: WeightSlot, delta: number): Promise<void>;
  setPlan(tier: PlanTier): Promise<void>;
  addMember(name: string, role: Role): Promise<string | null>;
  resetDemo(): Promise<void>;
  /** 로그아웃·탈퇴·모드 전환 시 메모리 상태 비우기 */
  reset(): void;
  applyRealtime(e: RtEvent): void;
  startRealtime(): Promise<void>;
  stopRealtime(): void;
  /** 앱이 다시 활성화되거나 재연결됐을 때 전체 재로드 */
  resync(): Promise<void>;
  /** 당겨서 새로고침: resync 와 같은 Promise 를 쓰며 refreshing 스피너만 켠다 */
  pullRefresh(): Promise<void>;
}

/** 함께한 사람 id 정리: 중복·본인 제거 */
const cleanWith = (ids: string[] | undefined, me: string): string[] => [...new Set(ids ?? [])].filter((x) => x && x !== me);

export const useApp = create<AppState>((set, get) => {
  const repo = () => getRepository();
  const refresh = async () => {
    const snap = await repo().load();
    set({ ...snap, ready: true, error: null });
    void saveWidgetState(snap);
  };
  /** fn 이 정상 종료되면 true, 예외(오류 상태 기록)면 false. 대부분의 액션은 반환값을 쓰지 않는다. */
  const guardOk = async (fn: () => Promise<void | false>): Promise<boolean> => {
    try {
      if ((await fn()) === false) return false;
      return true;
    } catch (e) {
      reportApiError(e); // 계정 삭제·세션 무효(401/403 user_not_found)면 로그아웃 처리
      set({ error: e instanceof Error ? e.message : String(e) });
      return false;
    }
  };
  const guard = async (fn: () => Promise<void>): Promise<void> => { await guardOk(fn); };
  let resyncing: Promise<void> | null = null;
  const resync = () => {
    if (!resyncing) resyncing = guard(refresh).finally(() => { resyncing = null; });
    return resyncing;
  };
  let unsubscribe: (() => void) | null = null;
  let subscribing = 0;
  return {
    ready: false,
    refreshing: false,
    error: null,
    repoKind: 'local-mock',
    init: async () => {
      set({ repoKind: repo().kind });
      await guard(refresh);
    },
    switchUser: (userId) => guard(async () => { await repo().setCurrentUser(userId); await refresh(); }),
    checkIn: (itemId, note, withIds) =>
      guardOk(async () => {
        const { schedule, currentUserId } = get();
        const item = schedule?.find((i) => i.id === itemId);
        if (!item || !currentUserId) return false;
        await repo().addCheckin({
          schedule_item_id: item.id,
          actor_user_id: currentUserId,
          category: item.category,
          note: note?.trim() ? note.trim() : null,
          with_user_ids: cleanWith(withIds, currentUserId),
          at: new Date(),
        });
        await refresh();
      }),
    undoCheckin: (logId) =>
      guard(async () => {
        await repo().deleteCheckin(logId);
        await refresh();
      }),
    quickLog: (optionKey, withIds) =>
      guard(async () => {
        const opt = QUICK_LOG_OPTIONS.find((o) => o.key === optionKey);
        const { currentUserId } = get();
        if (!opt || !currentUserId) return;
        // schedule_item_id = null, time_slot·applied_weight 는 Repository 가 시각·가중치로 자동 계산
        await repo().addCheckin({ schedule_item_id: null, actor_user_id: currentUserId, category: opt.category, note: opt.label, with_user_ids: cleanWith(withIds, currentUserId), at: new Date() });
        await refresh();
      }),
    setCheckinWith: (logId, ids) =>
      guard(async () => {
        const { logs, currentUserId } = get();
        const log = logs?.find((l) => l.id === logId);
        if (!log || !currentUserId || log.actor_user_id !== currentUserId) return; // actor 만
        await repo().updateCheckinWith(logId, cleanWith(ids, currentUserId));
        await refresh();
      }),
    leaveCheckin: (logId) =>
      guard(async () => {
        const { logs, currentUserId } = get();
        const log = logs?.find((l) => l.id === logId);
        if (!log || !currentUserId || !(log.with_user_ids ?? []).includes(currentUserId)) return;
        await repo().updateCheckinWith(logId, log.with_user_ids.filter((x) => x !== currentUserId));
        await refresh();
      }),
    updateSchedule: (id, patch) => guard(async () => { await repo().updateSchedule(id, patch); await refresh(); }),
    deleteSchedule: (id) => guard(async () => { await repo().deleteSchedule(id); await refresh(); }),
    updateBaby: (p) => guard(async () => { await repo().updateBaby(p); await refresh(); }),
    updateSpaceName: (name) => guard(async () => { await repo().updateSpaceName(name.trim()); await refresh(); }),
    grantDueConsent: async () => {
      try { await repo().grantDueConsent(DUE_CONSENT_VERSION); await refresh(); return null; } catch (e) { reportApiError(e); return mapDueConsentError(e); }
    },
    withdrawDueConsent: async () => {
      try { await repo().withdrawDueConsent(); await refresh(); return null; } catch (e) { reportApiError(e); return mapDueConsentError(e); }
    },
    updateSpaceTimeZone: (zone) => guard(async () => { await repo().updateSpaceTimeZone(zone); await refresh(); }),
    updateMemberName: (userId, name) => guard(async () => { await repo().updateMemberName(userId, name.trim()); await refresh(); }),
    adjustCoreWeight: (id, delta) =>
      guard(async () => {
        const { weights, currentUserId } = get();
        const next = coreWeightValue(weights ?? [], id) + delta;
        for (const r of coreWeightRows(id, next)) await repo().setWeight(r.category, r.time_slot, r.weight, currentUserId ?? '');
        await refresh();
      }),
    toggleReaction: (logId, reaction) =>
      guard(async () => {
        const { logs, currentUserId } = get();
        const log = logs?.find((l) => l.id === logId);
        // 리액션은 상대방의 기록에만 남길 수 있다. 같은 리액션을 다시 누르면 해제.
        if (!log || !currentUserId || participantsOf(log).includes(currentUserId)) return; // 참여자(actor·함께)는 리액션 불가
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
    reset: () => {
      get().stopRealtime();
      set({ ready: false, error: null, refreshing: false, space: undefined, members: undefined, weights: undefined, schedule: undefined, logs: undefined, currentUserId: undefined });
    },
    applyRealtime: (e) => {
      const patch = applyRealtimeEvent(get(), e);
      if (Object.keys(patch).length) set(patch);
    },
    resync,
    pullRefresh: async () => {
      set({ refreshing: true });
      try {
        await resync();
      } finally {
        set({ refreshing: false });
      }
    },
    startRealtime: async () => {
      get().stopRealtime();
      const r = repo();
      if (!r.subscribe) return;
      const ticket = ++subscribing;
      try {
        const stop = await r.subscribe({ onEvent: (e) => get().applyRealtime(e), onResync: () => void get().resync() });
        if (ticket !== subscribing) stop(); // 구독 준비 중에 해제됨
        else unsubscribe = stop;
      } catch (e) {
        set({ error: e instanceof Error ? e.message : String(e) });
      }
    },
    stopRealtime: () => {
      subscribing++;
      unsubscribe?.();
      unsubscribe = null;
    },
    resetDemo: () => guard(async () => { await repo().resetDemo(); await refresh(); }),
  };
});

// 공간(시간대)이 로드·변경·초기화될 때마다 날짜 계산 기준 시간대를 맞춘다. 값이 없으면 Asia/Seoul.
useApp.subscribe((st) => setSpaceTimeZone(st.space?.time_zone));
