// 바로가기 선택 처리 (순수 로직: 네이티브·스토어 import 없음, 의존성 주입). 네이티브 연결은 src/native/shortcutResponse.native.ts.
// 딥링크 URL 로는 완료시키지 않는다(외부 앱이 호출할 수 있다): 네이티브 바로가기 params 로만 들어온다.
import type { SupabaseClient } from '@supabase/supabase-js';
import { dateKey } from '@/domain/kst';
import { quickDone, type QuickDoneResult } from '@/lib/quickDone';

export interface ShortcutTarget {
  itemId: string;
  date: string;
  spaceId: string;
  userId: string;
}

export type ShortcutOutcome =
  | QuickDoneResult // ok · already · gone · open(오프라인·시간 초과·실패)
  | { status: 'stale' } // 날짜 지남·공간 다름·다른 계정·목록에 없음: 저장하지 않고 목록 확인 안내
  | { status: 'signedOut' } // 로그아웃·공간 없음: 대기 액션 폐기(로그인 후 자동 완료 금지)
  | { status: 'ignored' }; // 형식 오류·중복

export type AuthWait = 'authed' | 'signedOut' | 'timeout';

export interface ShortcutDeps {
  client: () => SupabaseClient | null;
  now: () => Date;
  /** 인증 확인·공간 로드(ready)까지 기다린다 */
  waitForAuth: () => Promise<AuthWait>;
  /** 인증 후 현재 상태(세션 사용자·공간·오늘 일정 목록) */
  current: () => { userId: string | null; spaceId: string | null; hasItem: (id: string) => boolean };
  /** 오늘 탭으로 이동 */
  openToday: () => void;
  /** 결과 표시(완료 안내·되돌리기)·resync */
  onResult: (o: ShortcutOutcome, t?: ShortcutTarget) => Promise<void> | void;
  done?: typeof quickDone;
}

export function parseShortcutParams(raw: unknown): ShortcutTarget | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === 'string' && r[k] ? (r[k] as string) : null);
  const itemId = s('itemId');
  const date = s('date');
  const spaceId = s('spaceId');
  const userId = s('userId');
  if (!itemId || !date || !spaceId || !userId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return { itemId, date, spaceId, userId };
}

const inflight = new Map<string, Promise<ShortcutOutcome>>();

/** 바로가기 1건 처리. 같은 일정·날짜의 중복 이벤트는 1회만(single-flight). */
export function handleShortcut(raw: unknown, deps: ShortcutDeps): Promise<ShortcutOutcome> {
  const target = parseShortcutParams(raw);
  if (!target) return Promise.resolve({ status: 'ignored' });
  const key = `${target.itemId}|${target.date}`;
  const existing = inflight.get(key);
  if (existing) return Promise.resolve({ status: 'ignored' });
  const job = (async (): Promise<ShortcutOutcome> => {
    const auth = await deps.waitForAuth();
    let outcome: ShortcutOutcome;
    if (auth === 'signedOut') {
      outcome = { status: 'signedOut' }; // 화면 이동은 라우트 가드가 로그인으로 보낸다
      await deps.onResult(outcome, target);
      return outcome;
    }
    if (auth === 'timeout') {
      outcome = { status: 'open' };
      await deps.onResult(outcome, target);
      return outcome;
    }
    deps.openToday();
    const cur = deps.current();
    const now = deps.now();
    // 세션 사용자·현재 공간·날짜·목록 검증: 바로가기가 남아 있던 다른 계정·다른 공간·어제 항목은 저장하지 않는다.
    if (!cur.userId || cur.userId !== target.userId || !cur.spaceId || cur.spaceId !== target.spaceId || target.date !== dateKey(now) || !cur.hasItem(target.itemId)) {
      outcome = { status: 'stale' };
    } else {
      outcome = await (deps.done ?? quickDone)(deps.client(), target.itemId, target.date, now);
    }
    await deps.onResult(outcome, target);
    return outcome;
  })().finally(() => { inflight.delete(key); });
  inflight.set(key, job);
  return job;
}
