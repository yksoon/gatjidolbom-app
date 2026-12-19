import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { isPlausibleInviteCode, normalizeInviteCode } from '@/lib/inviteCode';

/**
 * 초대 링크(gatjidolbom://invite?code=…)로 받은 코드를 로그인·온보딩이 끝날 때까지 보관한다.
 * 웹 OAuth 리다이렉트로 메모리가 사라질 수 있어 AsyncStorage 에도 저장하고, 24시간 뒤 만료한다.
 * 로그아웃(세션 정리)에서는 지우지 않는다. 부팅 중 잔여 세션 정리와 코드 수신이 겹쳐도 유실되지 않도록 TTL 로만 만료시킨다.
 */
export const PENDING_INVITE_KEY = 'gatjidolbom.pendingInvite.v1';
export const PENDING_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

interface PendingInviteState {
  code: string | null;
  savedAt: number;
  capture(raw: string | null | undefined, now?: number): boolean;
  hydrate(now?: number): Promise<void>;
  /** 현재 코드를 돌려주고 지운다 */
  consume(): string | null;
  clear(): void;
}

export const usePendingInvite = create<PendingInviteState>((set, get) => ({
  code: null,
  savedAt: 0,
  capture: (raw, now = Date.now()) => {
    if (typeof raw !== 'string' || !isPlausibleInviteCode(raw)) return false;
    const code = normalizeInviteCode(raw);
    set({ code, savedAt: now });
    void AsyncStorage.setItem(PENDING_INVITE_KEY, JSON.stringify({ code, savedAt: now })).catch(() => undefined);
    return true;
  },
  hydrate: async (now = Date.now()) => {
    try {
      const raw = await AsyncStorage.getItem(PENDING_INVITE_KEY);
      if (!raw) return;
      const v = JSON.parse(raw) as { code?: unknown; savedAt?: unknown };
      const savedAt = typeof v.savedAt === 'number' ? v.savedAt : 0;
      if (typeof v.code !== 'string' || !isPlausibleInviteCode(v.code) || now - savedAt > PENDING_INVITE_TTL_MS || savedAt > now + 60_000) {
        await AsyncStorage.removeItem(PENDING_INVITE_KEY).catch(() => undefined);
        return;
      }
      // 부팅 중 이미 더 새 코드를 받았다면 덮어쓰지 않는다.
      if (!get().code) set({ code: normalizeInviteCode(v.code), savedAt });
    } catch {
      /* 저장소 오류는 무시 */
    }
  },
  consume: () => {
    const c = get().code;
    get().clear();
    return c;
  },
  clear: () => {
    set({ code: null, savedAt: 0 });
    void AsyncStorage.removeItem(PENDING_INVITE_KEY).catch(() => undefined);
  },
}));
