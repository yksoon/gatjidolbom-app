import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export const BADGE_PREF_KEY = 'gatjidolbom.badge.v1';

interface BadgePrefState {
  /** 앱 아이콘 숫자 표시 (기본 켜짐). 이 기기에만 저장, 서버 저장 없음. */
  enabled: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setEnabled: (v: boolean) => Promise<void>;
}

export const useBadgePref = create<BadgePrefState>((set) => ({
  enabled: true,
  hydrated: false,
  hydrate: async () => {
    let enabled = true;
    try {
      enabled = (await AsyncStorage.getItem(BADGE_PREF_KEY)) !== 'off';
    } catch {
      enabled = true;
    }
    set({ enabled, hydrated: true });
  },
  setEnabled: async (v) => {
    set({ enabled: v });
    try {
      if (v) await AsyncStorage.removeItem(BADGE_PREF_KEY);
      else await AsyncStorage.setItem(BADGE_PREF_KEY, 'off');
    } catch {
      /* 저장 실패해도 이번 실행에는 반영된다 */
    }
  },
}));
