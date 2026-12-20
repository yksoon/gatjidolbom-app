import { create } from 'zustand';
import { getRepository } from '@/data';
import { applyRealtimeEvent, type RtEvent } from '@/data/realtime';
import type { Snapshot, NewSchedule, SchedulePatch, LogDays } from '@/data/repository';
import { addDaysKey, dateKey, setSpaceTimeZone } from '@/domain/kst';
import { DUE_CONSENT_VERSION, mapDueConsentError } from '@/domain/dueConsent';
import { getPlan, historyStartKey } from '@/utils/plan';
import { reportApiError } from '@/lib/sessionCheck';
import { saveWidgetState } from '@/native/widgetBridge';
import { QUICK_LOG_OPTIONS, participantsOf } from '@/domain/checkin';
import type { CheckinLog, PlanTier, Reaction, Role } from '@/domain/types';

/** 'YYYY-MM-DD' 키들을 연속 구간 [from, toExcl)으로 묶는다(한 번의 범위 조회로). */
export function groupDayRanges(keys: string[]): { from: string; toExcl: string; keys: string[] }[] {
  const sorted = [...new Set(keys)].sort();
  const out: { from: string; toExcl: string; keys: string[] }[] = [];
  for (const k of sorted) {
    const last = out[out.length - 1];
    if (last && last.toExcl === k) { last.toExcl = addDaysKey(k, 1); last.keys.push(k); }
    else out.push({ from: k, toExcl: addDaysKey(k, 1), keys: [k] });
  }
  return out;
}

/** 달력 점 캐시: 'YYYY-MM' → 기록 있는 날짜 집합 | 조회 중 | 실패. */
export type MarkedMonth = Set<string> | 'loading' | 'error';
export const monthOf = (key: string): string => key.slice(0, 7);

interface AppState extends Partial<Snapshot> {
  /** 날짜별 기록 로딩 상태. 'ready' 인 날짜의 기록만 logs 에 들어 있다. */
  logDays: LogDays;
  /** 기록 날짜들을 (없거나 실패한 것만) 조회해 logs 에 병합한다. watch=true(기본)면 새로고침 때 계속 갱신할 날짜로 기억한다. */
  ensureLogDays(keys: string[], opts?: { watch?: boolean }): Promise<void>;
  /** 돌봄 기록 달력의 '기록 있는 날' 점 캐시. 달력을 펼치거나 월을 옮길 때 그 달 범위만 1회 조회한다. */
  markedMonths: Record<string, MarkedMonth>;
  ensureMonthMarks(month: string): Promise<void>;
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
  toggleReaction(logId: string, reaction: Reaction): Promise<void>;
  addSchedule(n: NewSchedule): Promise<void>;
  setScheduleActive(id: string, active: boolean): Promise<void>;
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
  /** 지금 보고 있는(watch) 날짜들. 새로고침 때 오늘과 함께 다시 조회하고, 그 외 캐시 날짜는 버린다. */
  let watched = new Set<string>();
  /** keys 를 구간별로 조회. 실패한 날짜는 failed 에 모은다(예외는 reportApiError 로 세션 정리). */
  const fetchDays = async (keys: string[]): Promise<{ logs: CheckinLog[]; ok: string[]; failed: string[] }> => {
    const logs: CheckinLog[] = [];
    const ok: string[] = [];
    const failed: string[] = [];
    for (const g of groupDayRanges(keys)) {
      try {
        logs.push(...(await repo().loadLogs(g.from, g.toExcl)));
        ok.push(...g.keys);
      } catch (e) {
        reportApiError(e);
        failed.push(...g.keys);
      }
    }
    return { logs, ok, failed };
  };
  const refresh = async () => {
    const snap = await repo().load();
    const today = dateKey(new Date());
    const extra = [...watched].filter((k) => k !== today);
    const more = extra.length ? await fetchDays(extra) : { logs: [], ok: [], failed: [] as string[] };
    const logDays: LogDays = { [today]: 'ready' };
    more.ok.forEach((k) => { logDays[k] = 'ready'; });
    more.failed.forEach((k) => { logDays[k] = 'error'; });
    const logs = [...snap.logs, ...more.logs].sort((a, b) => a.checked_at.localeCompare(b.checked_at));
    set({ ...snap, logs, logDays, markedMonths: {}, ready: true, error: null });
    void saveWidgetState(snap);
  };
  const ensureLogDays = async (keys: string[], opts?: { watch?: boolean }) => {
    if (opts?.watch !== false) watched = new Set(keys);
    const st = get().logDays ?? {};
    const need = [...new Set(keys)].filter((k) => st[k] !== 'ready' && st[k] !== 'loading');
    if (!need.length) return;
    set({ logDays: { ...st, ...Object.fromEntries(need.map((k) => [k, 'loading' as const])) } });
    const res = await fetchDays(need);
    const cur = get();
    const fetched = new Set(res.ok);
    const kept = (cur.logs ?? []).filter((l) => !fetched.has(dateKey(new Date(l.checked_at))));
    const logs = [...kept, ...res.logs].sort((a, b) => a.checked_at.localeCompare(b.checked_at));
    const logDays: LogDays = { ...cur.logDays };
    res.ok.forEach((k) => { logDays[k] = 'ready'; });
    res.failed.forEach((k) => { logDays[k] = 'error'; });
    set({ logs, logDays });
  };
  const ensureMonthMarks = async (month: string) => {
    const cur = get().markedMonths ?? {};
    if (cur[month] instanceof Set || cur[month] === 'loading') return;
    const todayKey = dateKey(new Date());
    const first = `${month}-01`;
    const [y, m] = month.split('-').map(Number);
    const nextFirst = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`;
    const start = historyStartKey(getPlan(get().space), todayKey);
    const from = first < start ? start : first;
    const toExcl = nextFirst > addDaysKey(todayKey, 1) ? addDaysKey(todayKey, 1) : nextFirst;
    if (from >= toExcl) { set({ markedMonths: { ...cur, [month]: new Set<string>() } }); return; }
    set({ markedMonths: { ...cur, [month]: 'loading' } });
    try {
      const dates = await repo().loadLogDates(from, toExcl);
      // 조회 중 캐시가 비워졌으면(새로고침·시간대 변경) 결과를 버린다.
      if (get().markedMonths?.[month] !== 'loading') return;
      set({ markedMonths: { ...get().markedMonths, [month]: new Set(dates) } });
    } catch (e) {
      reportApiError(e);
      if (get().markedMonths?.[month] === 'loading') set({ markedMonths: { ...get().markedMonths, [month]: 'error' } });
    }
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
  /** Realtime 기록 변경을 달력 점에 반영: INSERT 는 캐시된 달에 점 추가, 'ready' 날의 로그가 0건이 되면 점 제거. */
  const syncMarks = (e: RtEvent, prevLogs: CheckinLog[]) => {
    const marks = get().markedMonths ?? {};
    const row = (e.eventType === 'DELETE' ? e.old : e.new) as { id?: string; checked_at?: string } | null;
    // DELETE 의 old 에는 id 만 올 수 있어, 삭제 전 로그에서 시각을 찾는다.
    const at = row?.checked_at ?? prevLogs.find((l) => l.id === row?.id)?.checked_at;
    if (!at) return;
    const key = dateKey(new Date(at));
    const entry = marks[monthOf(key)];
    if (!(entry instanceof Set)) return;
    if (e.eventType !== 'DELETE') {
      if (entry.has(key)) return;
      set({ markedMonths: { ...marks, [monthOf(key)]: new Set([...entry, key]) } });
    } else if (get().logDays?.[key] === 'ready' && !(get().logs ?? []).some((l) => dateKey(new Date(l.checked_at)) === key)) {
      const next = new Set(entry);
      next.delete(key);
      set({ markedMonths: { ...marks, [monthOf(key)]: next } });
    }
  };
  let unsubscribe: (() => void) | null = null;
  let subscribing = 0;
  return {
    ready: false,
    refreshing: false,
    error: null,
    logDays: {},
    markedMonths: {},
    ensureMonthMarks,
    ensureLogDays,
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
        // schedule_item_id = null, time_slot 은 Repository 가 시각으로 계산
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
    updateSpaceTimeZone: (zone) => guard(async () => { await repo().updateSpaceTimeZone(zone); watched = new Set(); await refresh(); }),
    updateMemberName: (userId, name) => guard(async () => { await repo().updateMemberName(userId, name.trim()); await refresh(); }),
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
      watched = new Set();
      set({ ready: false, error: null, refreshing: false, space: undefined, members: undefined, schedule: undefined, logs: undefined, logDays: {}, markedMonths: {}, currentUserId: undefined });
    },
    applyRealtime: (e) => {
      const prevZone = get().space?.time_zone ?? null;
      const prevLogs = get().logs ?? [];
      const patch = applyRealtimeEvent(get(), e);
      if (!Object.keys(patch).length) return;
      set(patch);
      if (e.table === 'checkin_logs') syncMarks(e, prevLogs);
      if (patch.space && (patch.space.time_zone ?? null) !== prevZone) {
        // 다른 기기가 공간 시간대를 바꿨다: 날짜 경계가 달라지므로 캐시를 비우고 오늘부터 다시 로드
        watched = new Set();
        set({ logDays: {}, markedMonths: {} });
        void get().resync();
      }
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
