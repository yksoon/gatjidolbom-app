import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_KEY = 'gatjidolbom.theme.v1';
export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

/** 기본값: 저장된 선택이 없으면 '시스템'(userInterfaceStyle automatic, 빌드 11부터). 기본값 자체는 저장하지 않는다. */
export function defaultThemeMode(): ThemeMode {
  return 'system';
}

export function parseThemeMode(raw: unknown): ThemeMode | null {
  return raw === 'system' || raw === 'light' || raw === 'dark' ? raw : null;
}

interface ThemeState {
  mode: ThemeMode;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
}

/** 선택값은 이 기기에만 저장한다(서버 저장 없음). */
export const useThemeStore = create<ThemeState>((set) => ({
  mode: defaultThemeMode(),
  hydrated: false,
  hydrate: async () => {
    let saved: ThemeMode | null = null;
    try {
      saved = parseThemeMode(await AsyncStorage.getItem(THEME_KEY));
    } catch {
      saved = null;
    }
    // 사용자가 명시적으로 고른 값만 저장돼 있다. 없으면 '시스템'.
    set({ mode: saved ?? defaultThemeMode(), hydrated: true });
  },
  setMode: async (mode) => {
    set({ mode });
    try {
      await AsyncStorage.setItem(THEME_KEY, mode);
    } catch {
      /* 저장 실패해도 이번 실행에는 반영된다 */
    }
  },
}));
