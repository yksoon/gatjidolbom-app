import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { SUPPORTED_LANGUAGES, type Lang } from './index';

export const LANGUAGE_KEY = 'gatjidolbom.language.v1';
export type LanguagePref = 'system' | Lang;
export const LANGUAGE_PREFS: LanguagePref[] = ['system', ...SUPPORTED_LANGUAGES];

/** 저장된 값 검증. 'system' 은 저장하지 않으므로 지원 언어만 통과(그 외 null). */
export function parseLanguagePref(raw: unknown): LanguagePref | null {
  return raw === 'system' || (typeof raw === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(raw)) ? (raw as LanguagePref) : null;
}

interface LanguageState {
  pref: LanguagePref;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setPref: (pref: LanguagePref) => Promise<void>;
}

/** 선택값은 이 기기에만 저장한다(서버 저장 없음). 명시 선택만 저장하고 'system' 은 키를 지운다. */
export const useLanguageStore = create<LanguageState>((set) => ({
  pref: 'system',
  hydrated: false,
  hydrate: async () => {
    let saved: LanguagePref | null = null;
    try {
      saved = parseLanguagePref(await AsyncStorage.getItem(LANGUAGE_KEY));
    } catch {
      saved = null;
    }
    set({ pref: saved ?? 'system', hydrated: true });
  },
  setPref: async (pref) => {
    set({ pref });
    try {
      if (pref === 'system') await AsyncStorage.removeItem(LANGUAGE_KEY);
      else await AsyncStorage.setItem(LANGUAGE_KEY, pref);
    } catch {
      /* 저장 실패해도 이번 실행에는 반영된다 */
    }
  },
}));
