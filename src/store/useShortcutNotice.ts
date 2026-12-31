// 앱 아이콘 바로가기 결과 안내(오늘 탭 상단). 오늘 탭이 아직 마운트되기 전(cold start)에 결과가 와도 여기에 보관했다가 탭이 뜨면 1회만 보여준다.
// 순수 상태만(네이티브 import 없음). 표시·타이머는 components/ShortcutNotice.tsx, 결과 연결은 native/shortcutResponse.native.ts.
import { create } from 'zustand';
import { t } from '@/i18n';
import type { ShortcutOutcome } from '@/lib/quickActionHandler';
import { feedbackText } from '@/lib/quickDone';

export const SHORTCUT_NOTICE_MS = 6000;

export interface ShortcutNotice {
  /** 안내마다 증가하는 번호: 같은 안내를 두 번 보이지 않고, 늦은 비동기 결과가 새 안내를 덮지 않게 한다 */
  id: number;
  kind: 'ok' | 'info';
  message: string;
  /** 되돌리기 대상(저장된 기록 id). 있을 때만 '되돌리기' 버튼 */
  logId?: string;
  title?: string;
  userId: string | null;
  spaceId: string | null;
  /** 처음 화면에 보인 시각 + 6초. 보이기 전에는 null(타이머는 화면에 뜬 뒤 시작) */
  expiresAt: number | null;
  busy: boolean;
}

export interface NoticeContext { userId: string | null; spaceId: string | null }

/** 결과 → 안내. 로그아웃·형식 오류·중복은 안내 없음(null). ok 만 되돌리기 가능, 나머지는 같은 자리에 문구만. */
export function noticeFromOutcome(o: ShortcutOutcome, ctx: NoticeContext): Omit<ShortcutNotice, 'id' | 'expiresAt' | 'busy'> | null {
  if (o.status === 'ignored' || o.status === 'signedOut') return null;
  if (o.status === 'ok') {
    return { kind: 'ok', message: feedbackText({ ...o, together: false }), logId: o.logId, title: o.title, ...ctx };
  }
  if (o.status === 'stale') return { kind: 'info', message: t('quickActions.stale'), ...ctx };
  return { kind: 'info', message: o.status === 'open' ? t('quickDone.failed') : feedbackText(o), ...ctx };
}

interface NoticeState {
  notice: ShortcutNotice | null;
  seq: number;
  show(n: Omit<ShortcutNotice, 'id' | 'expiresAt' | 'busy'>): number;
  /** 화면에 처음 보인 때 호출: 남은 시간 시작점을 정한다(이미 정해졌으면 그대로 → 탭을 오가도 6초를 넘기지 않는다) */
  markShown(id: number, now?: number): void;
  dismiss(id: number): void;
  clear(): void;
  /** 로그아웃·다른 계정·다른 공간이면 비운다 */
  clearIfStale(ctx: NoticeContext & { signedOut?: boolean }): void;
  undo(deps: { undoCheckin(logId: string): Promise<void>; stillLogged(logId: string): boolean }): Promise<void>;
}

export const useShortcutNotice = create<NoticeState>((set, get) => ({
  notice: null,
  seq: 0,
  show: (n) => {
    const id = get().seq + 1;
    set({ seq: id, notice: { ...n, id, expiresAt: null, busy: false } });
    return id;
  },
  markShown: (id, now = Date.now()) => {
    const n = get().notice;
    if (!n || n.id !== id || n.expiresAt !== null) return;
    set({ notice: { ...n, expiresAt: now + SHORTCUT_NOTICE_MS } });
  },
  dismiss: (id) => {
    const n = get().notice;
    if (n && n.id === id && !n.busy) set({ notice: null });
  },
  clear: () => set({ notice: null }),
  clearIfStale: ({ userId, spaceId, signedOut }) => {
    const n = get().notice;
    if (!n) return;
    if (signedOut || (userId !== null && n.userId !== userId) || (spaceId !== null && n.spaceId !== spaceId)) set({ notice: null });
  },
  undo: async (deps) => {
    const n = get().notice;
    if (!n || !n.logId || n.busy) return; // 중복 탭 무시
    const { id, logId } = n;
    set({ notice: { ...n, busy: true } });
    let failed = false;
    try {
      await deps.undoCheckin(logId);
      failed = deps.stillLogged(logId); // useApp.undoCheckin 은 오류를 삼키므로 기록이 남아 있는지로 확인
    } catch {
      failed = true;
    }
    const cur = get().notice;
    if (!cur || cur.id !== id) return; // 그 사이 로그아웃·다른 안내로 바뀜
    const nextId = get().seq + 1;
    set({
      seq: nextId,
      notice: { id: nextId, kind: 'info', message: failed ? t('quickActions.undoFailed') : t('quickActions.undone'), userId: cur.userId, spaceId: cur.spaceId, expiresAt: null, busy: false },
    });
  },
}));
