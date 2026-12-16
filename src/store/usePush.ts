import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { getSupabase } from '@/lib/supabase';
import { getPermission, getPushToken, pushPlatform, requestPermission } from '@/native/push';
import { currentLocale } from '@/i18n';
import { loadPrefs, registerPushToken, removePushToken, savePrefs } from '@/lib/pushRegistry';
import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs, type PushPermission } from '@/lib/pushPrefs';

const DISMISS_KEY = 'gatjidolbom.push.prompt.v1';

interface PushState {
  permission: PushPermission | 'unknown';
  token: string | null;
  prefs: NotificationPrefs;
  /** 설명 카드를 '나중에'로 닫았는지 */
  dismissed: boolean;
  busy: boolean;
  /** 로그인·공간 준비 후: 권한 상태 확인, 이미 허용이면 조용히 토큰 갱신, 설정 로드 */
  sync(userId: string): Promise<void>;
  /** 설명 카드의 '알림 켜기': 시스템 권한 요청 -> 토큰 등록 */
  enable(userId: string): Promise<PushPermission>;
  dismiss(): Promise<void>;
  updatePrefs(userId: string, patch: Partial<NotificationPrefs>): Promise<void>;
  /** 로그아웃·탈퇴 전: 서버에서 이 기기 토큰 삭제 (실패해도 진행) */
  unregister(): Promise<void>;
  /** 앱 언어가 바뀐 뒤: 이미 등록된 토큰을 새 locale 로 다시 등록 (실패 무시, 다음 sync 에서 재시도) */
  refreshLocale(): Promise<void>;
}

export const usePush = create<PushState>((set, get) => ({
  permission: 'unknown',
  token: null,
  prefs: DEFAULT_NOTIFICATION_PREFS,
  dismissed: false,
  busy: false,
  sync: async (userId) => {
    const client = getSupabase();
    const permission = await getPermission();
    const dismissed = (await AsyncStorage.getItem(DISMISS_KEY).catch(() => null)) === '1';
    set({ permission, dismissed });
    if (!client) return;
    try { set({ prefs: await loadPrefs(client, userId) }); } catch { /* 오프라인: 기본값 유지 */ }
    if (permission === 'granted' && pushPlatform) {
      const token = await getPushToken();
      if (token) {
        try { await registerPushToken(client, token, pushPlatform, currentLocale()); set({ token }); } catch { /* 다음 실행에 재시도 */ }
      }
    }
  },
  enable: async (userId) => {
    set({ busy: true });
    try {
      const permission = await requestPermission();
      set({ permission });
      if (permission === 'granted') await get().sync(userId);
      return permission;
    } finally {
      set({ busy: false });
    }
  },
  dismiss: async () => {
    set({ dismissed: true });
    await AsyncStorage.setItem(DISMISS_KEY, '1').catch(() => undefined);
  },
  updatePrefs: async (userId, patch) => {
    const next = { ...get().prefs, ...patch };
    set({ prefs: next });
    const client = getSupabase();
    if (client) await savePrefs(client, userId, next).catch(() => undefined);
  },
  refreshLocale: async () => {
    const { token } = get();
    const client = getSupabase();
    if (!client || !token || !pushPlatform) return;
    try { await registerPushToken(client, token, pushPlatform, currentLocale()); } catch { /* 다음 sync 에서 재시도 */ }
  },
  unregister: async () => {
    const { token } = get();
    set({ token: null, prefs: DEFAULT_NOTIFICATION_PREFS, permission: 'unknown' });
    const client = getSupabase();
    if (client && token) await removePushToken(client, token).catch(() => undefined);
  },
}));
