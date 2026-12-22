import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { STORE_REVIEW_PLATFORMS } from '@/config/features';
import { reconcileDays, shouldRequestReview } from '@/domain/reviewPrompt';
import { isStoreReviewAvailable, requestStoreReview } from '@/native/storeReview';

export const REVIEW_KEY = 'gatjidolbom.storeReview.v1';
export const REVIEW_DELAY_MS = 2000;
export const REVIEW_BLOCK_MS = 60_000;

interface Stored { userId: string | null; days: string[]; lastRequestedAt: number | null; lastRequestedVersion: string | null }

let chain: Promise<unknown> = Promise.resolve();
/** 읽기·쓰기를 한 줄로 직렬화한다(실패해도 다음 작업은 진행). */
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

let lastBlockAt = 0;
/** 오류·동의 폼·구매 종료 등 별점 요청을 잠시 피해야 할 사건을 알린다. */
export function noteReviewBlocker(now: number = Date.now()): void {
  lastBlockAt = now;
}
export function isReviewBlocked(now: number = Date.now()): boolean {
  return now - lastBlockAt < REVIEW_BLOCK_MS;
}
export function resetReviewBlockerForTest(): void {
  lastBlockAt = 0;
  chain = Promise.resolve();
  inFlight = false;
}

/** 저장값 읽기. 없으면 빈 값, 손상·실패면 null. */
async function load(): Promise<Stored | null> {
  try {
    const raw = await AsyncStorage.getItem(REVIEW_KEY);
    if (raw == null) return { userId: null, days: [], lastRequestedAt: null, lastRequestedVersion: null };
    const v = JSON.parse(raw) as Partial<Stored>;
    if (!v || typeof v !== 'object' || !Array.isArray(v.days) || !v.days.every((d) => typeof d === 'string')) return null;
    if (v.userId != null && typeof v.userId !== 'string') return null;
    if (v.lastRequestedAt != null && typeof v.lastRequestedAt !== 'number') return null;
    if (v.lastRequestedVersion != null && typeof v.lastRequestedVersion !== 'string') return null;
    return { userId: v.userId ?? null, days: v.days, lastRequestedAt: v.lastRequestedAt ?? null, lastRequestedVersion: v.lastRequestedVersion ?? null };
  } catch {
    return null;
  }
}

async function save(s: Stored): Promise<boolean> {
  try {
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** 오늘 내 기록 유무로 날짜 목록을 맞춘다. 다른 계정이면 days만 초기화(요청 이력은 기기 기준 유지). */
export function syncReviewDays(userId: string, today: string, hasOwnToday: boolean): Promise<void> {
  return serial(async () => {
    const s = await load();
    if (!s) return;
    const base = s.userId === userId ? s.days : [];
    const days = reconcileDays(base, today, hasOwnToday);
    if (s.userId === userId && days.length === s.days.length && days.every((d, i) => d === s.days[i])) return;
    await save({ ...s, userId, days });
  });
}

/** 탈퇴 성공 시 계정 연결 값(userId·days)을 지운다. 요청 이력은 기기 기준으로 남긴다. */
export function clearReviewAccountData(): Promise<void> {
  return serial(async () => {
    const s = await load();
    if (!s) return;
    await save({ ...s, userId: null, days: [] });
  });
}

let inFlight = false;

/** 조건이 맞으면 OS 별점 팝업을 요청한다. 직전에 집계를 다시 맞추고, 요청 이력은 요청 전에 먼저 저장한다. 요청했으면 true. */
export function maybeRequestReview(p: { userId: string; today: string; hasOwnToday: boolean; now?: number; version?: string | null; isCancelled?: () => boolean }): Promise<boolean> {
  if (inFlight) return Promise.resolve(false);
  inFlight = true;
  const run = serial(async () => {
    if (Platform.OS === 'web' || !STORE_REVIEW_PLATFORMS.includes(Platform.OS)) return false;
    const now = p.now ?? Date.now();
    const version = p.version !== undefined ? p.version : Application.nativeApplicationVersion;
    const s = await load();
    if (!s) return false;
    const days = reconcileDays(s.userId === p.userId ? s.days : [], p.today, p.hasOwnToday);
    const next: Stored = { ...s, userId: p.userId, days };
    if (!shouldRequestReview({ days, today: p.today, now, appVersion: version, lastRequestedAt: s.lastRequestedAt, lastRequestedVersion: s.lastRequestedVersion, blocked: isReviewBlocked(now) })) {
      await save(next);
      return false;
    }
    if (p.isCancelled?.() || !(await isStoreReviewAvailable())) { await save(next); return false; }
    if (!(await save({ ...next, lastRequestedAt: now, lastRequestedVersion: version ?? null }))) return false;
    return requestStoreReview();
  });
  return run.catch(() => false).finally(() => { inFlight = false; });
}
