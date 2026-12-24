// 위젯 동기화 컨트롤러: 스냅샷 디바운스 저장·토큰 발급/등록/폐기·삭제(세대 번호로 늦은 작업이 되살리지 못하게 막음).
// 순수 로직 + 주입 가능한 의존성이라 Jest 에서 네이티브 없이 검증한다. 토큰 값·세션은 로그에 남기지 않는다.
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildWidgetSnapshot, snapshotContentKey, type WidgetSnapshotInput } from '@/domain/widgetSnapshot';
import type { WidgetBridge } from '@/native/widgetBridge';
import { widgetBridge } from '@/native/widgetBridge';
import { getSupabase, readSupabaseEnv } from '@/lib/supabase';

export const WIDGET_SAVE_DEBOUNCE_MS = 500;
/** 토큰 재등록 주기(서버의 90일 미사용 만료보다 훨씬 짧게) */
export const WIDGET_TOKEN_REREGISTER_MS = 7 * 24 * 60 * 60 * 1000;
export const WIDGET_REVOKE_TIMEOUT_MS = 3000;

export interface WidgetSyncDeps {
  bridge: WidgetBridge;
  client: () => SupabaseClient | null;
  platform: () => 'ios' | 'android' | null;
  randomToken: () => string;
  now: () => number;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function createWidgetSync(deps: WidgetSyncDeps) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastKey = '';
  let issuing = false;

  const cancelPending = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  /** 스냅샷을 500ms 디바운스로 저장. 내용이 같으면 생략(loadedAt 은 비교에서 제외). */
  function scheduleSave(input: WidgetSnapshotInput, loadedAt: Date) {
    if (!deps.bridge.available) return;
    cancelPending();
    const gen = generation;
    timer = setTimeout(() => {
      timer = null;
      if (gen !== generation) return;
      const snap = buildWidgetSnapshot(input, loadedAt, new Date(deps.now()));
      const key = snapshotContentKey(snap);
      if (key === lastKey) return;
      lastKey = key;
      void deps.bridge.saveSnapshot(JSON.stringify(snap)).then(() => deps.bridge.reload());
    }, WIDGET_SAVE_DEBOUNCE_MS);
  }

  /** 로그인 + 공간 준비 후 호출. 토큰이 없거나 7일이 지났으면 발급·등록. 실패해도 앱 동작엔 영향 없고 다음 진입 때 다시 시도. */
  async function ensureToken(): Promise<void> {
    const platform = deps.platform();
    const client = deps.client();
    if (!deps.bridge.available || !platform || !client || issuing) return;
    issuing = true;
    const gen = generation;
    try {
      const env = readSupabaseEnv();
      if (env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_ANON_KEY) await deps.bridge.configure(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
      let info = await deps.bridge.getTokenInfo();
      if (gen !== generation) return;
      if (!info) {
        await deps.bridge.storeToken(deps.randomToken());
        info = await deps.bridge.getTokenInfo();
        if (gen !== generation) { await deps.bridge.clearAll(); return; }
      }
      if (!info) return;
      const due = info.registeredAt == null || deps.now() - info.registeredAt >= WIDGET_TOKEN_REREGISTER_MS;
      if (!due) return;
      const { error } = await client.rpc('register_widget_token', { p_hash: info.hash, p_platform: platform });
      if (error) return;
      // 등록 중에 로그아웃·삭제가 일어났다면 방금 만든 토큰을 되살리지 않는다.
      if (gen !== generation) { await deps.bridge.clearAll(); return; }
      await deps.bridge.markTokenRegistered(deps.now());
    } catch {
      /* 다음 진입 때 재시도 */
    } finally {
      issuing = false;
    }
  }

  /** 로그아웃·세션 정리·탈퇴·공간 없음: 예약 취소 → 로컬(스냅샷·완료 캐시·토큰) 삭제 + 위젯 갱신 → (세션이 있으면) 서버 토큰 폐기. */
  async function teardown(opts: { revoke: boolean }): Promise<void> {
    generation += 1;
    cancelPending();
    lastKey = '';
    if (!deps.bridge.available) return;
    const info = await deps.bridge.getTokenInfo();
    await deps.bridge.clearAll();
    const client = deps.client();
    if (opts.revoke && info && client) {
      await Promise.race([
        Promise.resolve(client.rpc('revoke_widget_token', { p_hash: info.hash })).then(() => undefined, () => undefined),
        new Promise<void>((r) => setTimeout(r, WIDGET_REVOKE_TIMEOUT_MS)),
      ]);
    }
  }

  /** 앱 복귀 때: 위젯 완료가 앱 스냅샷(loadedAt)보다 최신이면 true → 호출 측이 resync() 1회. */
  async function widgetCompletedAfter(loadedAtMs: number): Promise<boolean> {
    if (!deps.bridge.available) return false;
    const at = await deps.bridge.lastCompletionAt();
    return at != null && at > loadedAtMs;
  }

  return { scheduleSave, ensureToken, teardown, cancelPending, widgetCompletedAfter, generation: () => generation };
}

export const widgetSync = createWidgetSync({
  bridge: widgetBridge,
  client: () => getSupabase(),
  platform: () => (Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : null),
  randomToken: () => hex(Crypto.getRandomBytes(32)),
  now: () => Date.now(),
});
