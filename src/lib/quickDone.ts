// 일정 알림 '완료' 액션 처리 (순수 로직: 네이티브 모듈 import 없음, 웹 안전).
// 네이티브 연결(리스너·로컬 알림·뱃지)은 src/native/notificationResponse.native.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addDaysKey, isValidTimeZone, makeZoned, parseDateKey, spaceTimeZone, zonedParts } from '@/domain/kst';
import type { Category } from '@/domain/types';
import { insertCheckinRow } from '@/data/supabaseRepository';
import { t } from '@/i18n';

export type QuickDoneStatus = 'ok' | 'already' | 'gone' | 'open';
export interface QuickDoneResult {
  status: QuickDoneStatus;
  title?: string;
  /** 함께 완료로 저장했는가(ok 일 때) */
  together?: boolean;
  /** 저장한 기록 id(ok 일 때) */
  logId?: string;
}
export interface QuickDoneOptions {
  /** true 면 본인 외 구성원이 정확히 1명일 때만 그 사람과 함께 저장한다(아니면 저장 없이 'open'). */
  together?: boolean;
}

export const QUICK_DONE_TIMEOUT_MS = 8000;
export const QUICK_DONE_STORE_KEY = 'gatjidolbom.quickdone.v1';
export const QUICK_DONE_STORE_MAX = 50;
export const DONE_ACTION_ID = 'done';
export const DONE_TOGETHER_ACTION_ID = 'done_together';
export const DEFAULT_ACTION_ID = 'expo.modules.notifications.actions.DEFAULT';

const OPEN: QuickDoneResult = { status: 'open' };

async function run(client: SupabaseClient, itemId: string, occurrenceDate: string, now: Date, opts: QuickDoneOptions): Promise<QuickDoneResult> {
  // ① 세션 (필요하면 SDK 가 refresh). 백그라운드에서는 signOut 정리를 하지 않는다.
  const { data: s, error: se } = await client.auth.getSession();
  const uid = s?.session?.user?.id;
  if (se || !uid) return OPEN;
  // ② 일정 조회 (RLS 로 소속 검증) + 공간 시간대(앱 종료 상태에서는 전역 시간대가 아직 기본값이다)
  const { data: item, error: ie } = await client.from('schedule_items').select('id,space_id,title,category,is_active').eq('id', itemId).maybeSingle();
  if (ie) return OPEN;
  if (!item || item.is_active === false) return { status: 'gone' };
  const title = String(item.title);
  const { data: sp, error: pe } = await client.from('care_spaces').select('time_zone').eq('id', item.space_id).maybeSingle();
  if (pe) return OPEN;
  const tz = (sp as { time_zone?: string | null } | null)?.time_zone;
  const zone = isValidTimeZone(tz) ? (tz as string) : spaceTimeZone();
  const keyOf = (d: Date) => {
    const p = zonedParts(d, zone);
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  };
  // ③ 오늘 발생분이 아니면(23:45 의 내일 일정 10분 전 알림 등) 앱에서 처리하도록 넘긴다.
  const key = keyOf(now);
  if (occurrenceDate !== key) return OPEN;
  // ④ 오늘 이미 완료했는가 (오늘 화면과 같은 기준: 그 날짜에 체크인이 하나라도)
  const p = parseDateKey(key);
  const from = makeZoned(zone, p.year, p.month, p.day).toISOString();
  const nk = parseDateKey(addDaysKey(key, 1));
  const to = makeZoned(zone, nk.year, nk.month, nk.day).toISOString();
  const { data: logs, error: le } = await client
    .from('checkin_logs').select('id,schedule_item_id,checked_at').eq('schedule_item_id', itemId).gte('checked_at', from).lt('checked_at', to);
  if (le) return OPEN;
  if ((logs ?? []).some((l: { checked_at: string }) => keyOf(new Date(l.checked_at)) === key)) return { status: 'already', title };
  // ⑤ 함께 완료: 다른 구성원이 정확히 1명일 때만(앱의 '함께' 와 같다). 그 외에는 혼자 완료로 바꾸지 않고 앱에서 고르게 한다.
  let withIds: string[] = [];
  if (opts.together) {
    const { data: ms, error: me } = await client.from('space_members').select('user_id').eq('space_id', item.space_id);
    if (me) return OPEN;
    const others = [...new Set(((ms ?? []) as { user_id: string }[]).map((m) => m.user_id).filter((id) => id && id !== uid))];
    if (others.length !== 1) return OPEN;
    withIds = others;
  }
  const row = await insertCheckinRow(client, String(item.space_id), {
    schedule_item_id: itemId, actor_user_id: uid, category: item.category as Category, note: null, with_user_ids: withIds, at: now,
  });
  return { status: 'ok', title, together: withIds.length > 0, logId: row?.id };
}

/** 전체 8초 타임아웃. 실패·오류는 모두 'open'(앱에서 확인) 으로 수렴한다. client 가 null(LocalMock)이면 no-op 'open'. */
export async function quickDone(
  client: SupabaseClient | null,
  itemId: string,
  occurrenceDate: string,
  now: Date = new Date(),
  timeoutMs: number = QUICK_DONE_TIMEOUT_MS,
  opts: QuickDoneOptions = {},
): Promise<QuickDoneResult> {
  if (!client) return OPEN;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<QuickDoneResult>((resolve) => {
    timer = setTimeout(() => resolve(OPEN), timeoutMs);
  });
  try {
    return await Promise.race([run(client, itemId, occurrenceDate, now, opts).catch(() => OPEN), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** 응답에서 일정 정보 추출: content.data 우선, 없으면 trigger.payload (iOS 원격 알림). */
export interface ParsedResponse {
  key: string;
  action: string;
  itemId: string;
  occurrenceDate: string;
}
export function parseResponse(r: unknown): ParsedResponse | null {
  const o = r as {
    actionIdentifier?: string;
    notification?: { request?: { identifier?: string; content?: { data?: Record<string, unknown> }; trigger?: { payload?: Record<string, unknown> } } };
  } | null;
  const req = o?.notification?.request;
  if (!req) return null;
  const cd = req.content?.data;
  const data = cd && Object.keys(cd).length > 0 ? cd : req.trigger?.payload;
  if (!data || data.type !== 'schedule' || typeof data.itemId !== 'string' || !data.itemId) return null;
  const action = o?.actionIdentifier ?? DEFAULT_ACTION_ID;
  return {
    key: `${req.identifier ?? ''}|${action}`,
    action,
    itemId: data.itemId,
    occurrenceDate: typeof data.occurrenceDate === 'string' ? data.occurrenceDate : '',
  };
}

async function seen(key: string): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(QUICK_DONE_STORE_KEY);
    return (JSON.parse(raw ?? '[]') as string[]).includes(key);
  } catch {
    return false;
  }
}
async function remember(key: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(QUICK_DONE_STORE_KEY);
    const list = (JSON.parse(raw ?? '[]') as string[]).filter((k) => k !== key);
    list.push(key);
    await AsyncStorage.setItem(QUICK_DONE_STORE_KEY, JSON.stringify(list.slice(-QUICK_DONE_STORE_MAX)));
  } catch {
    // 기록 실패는 무시
  }
}

export interface ResponseDeps {
  client: SupabaseClient | null;
  now?: () => Date;
  /** quickDone 결과 후처리(뱃지·resync·피드백 알림) */
  onResult: (r: QuickDoneResult) => Promise<void> | void;
  /** 기본 탭: 앱 화면으로 이동 */
  onOpen: () => void;
}

const inflight = new Map<string, Promise<QuickDoneResult | null>>();

/** 알림 응답 1건 처리. 같은 응답은 1회만(영속 기록 + single-flight). 처리했으면 결과, 무시했으면 null. */
export function handleResponse(r: unknown, deps: ResponseDeps): Promise<QuickDoneResult | null> {
  const p = parseResponse(r);
  if (!p) return Promise.resolve(null);
  // 완료·함께 완료는 같은 일정·날짜에서 하나의 single-flight (각각 눌러도 1건)
  const isDone = p.action === DONE_ACTION_ID || p.action === DONE_TOGETHER_ACTION_ID;
  const doneKey = isDone ? `done|${p.itemId}|${p.occurrenceDate}` : p.key;
  const existing = inflight.get(p.key) ?? (isDone ? inflight.get(doneKey) : undefined);
  if (existing) return existing;
  const job = (async (): Promise<QuickDoneResult | null> => {
    if (await seen(p.key)) return null;
    if (p.action === DEFAULT_ACTION_ID) {
      await remember(p.key);
      deps.onOpen();
      return null;
    }
    if (p.action !== DONE_ACTION_ID && p.action !== DONE_TOGETHER_ACTION_ID) return null;
    await remember(p.key);
    const res = await quickDone(deps.client, p.itemId, p.occurrenceDate, (deps.now ?? (() => new Date()))(), QUICK_DONE_TIMEOUT_MS, { together: p.action === DONE_TOGETHER_ACTION_ID });
    await deps.onResult(res);
    return res;
  })().finally(() => {
    inflight.delete(p.key);
    if (inflight.get(doneKey) === job) inflight.delete(doneKey);
  });
  inflight.set(p.key, job);
  inflight.set(doneKey, job);
  return job;
}

export function feedbackText(r: QuickDoneResult): string {
  if (r.status === 'ok') return t(r.together ? 'quickDone.okTogether' : 'quickDone.ok', { title: r.title ?? '' });
  if (r.status === 'already') return t('quickDone.already');
  if (r.status === 'gone') return t('quickDone.gone');
  return t('quickDone.failed');
}
