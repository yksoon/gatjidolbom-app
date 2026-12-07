import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_KEY = 'gatjidolbom.theme.v1';
export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

/**
 * 시스템 설정을 따라갈 수 있는가.
 * 웹: prefers-color-scheme 으로 항상 가능. 네이티브: app.json userInterfaceStyle 이 automatic 일 때만
 * (light 로 고정된 빌드에서는 useColorScheme 이 항상 light 라 의미가 없다).
 */
export function isSystemThemeSupported(): boolean {
  if (Platform.OS === 'web') return true;
  return Constants.expoConfig?.userInterfaceStyle === 'automatic';
}

/** 기본값: 시스템이 automatic 으로 지원되는 네이티브 빌드만 '시스템', 그 외는 기존 경험 유지(라이트). */
export function defaultThemeMode(): ThemeMode {
  return Platform.OS !== 'web' && isSystemThemeSupported() ? 'system' : 'light';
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
    // 저장된 시스템 모드라도 지원되지 않는 환경이면 기본값으로 되돌린다.
    const mode = saved === 'system' && !isSystemThemeSupported() ? defaultThemeMode() : (saved ?? defaultThemeMode());
    set({ mode, hydrated: true });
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
