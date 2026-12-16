import { createInstance } from 'i18next';
import { getLocales } from 'expo-localization';
import ko from './locales/ko.json';
import en from './locales/en.json';
import ja from './locales/ja.json';
import es from './locales/es.json';

export const SUPPORTED_LANGUAGES = ['ko', 'en', 'ja', 'es'] as const;
export type Lang = (typeof SUPPORTED_LANGUAGES)[number];
export const FALLBACK_LANGUAGE: Lang = 'en';

interface LocaleLike {
  languageCode?: string | null;
  regionCode?: string | null;
}

/** 기기 선호 언어 목록에서 첫 번째 지원 언어. 지원 언어가 없으면 en. (첫 항목이 미지원이어도 다음 항목을 본다) */
export function resolveLanguage(locales: readonly LocaleLike[] | null | undefined): Lang {
  for (const l of locales ?? []) {
    const code = l.languageCode?.toLowerCase();
    if (code && (SUPPORTED_LANGUAGES as readonly string[]).includes(code)) return code as Lang;
  }
  return FALLBACK_LANGUAGE;
}

/** 웹 캡처 전용(EXPO_PUBLIC_FORCE_LOCALE=ko|en|ja|es 로 export 한 번들). 프로덕션 env 에는 넣지 않는다. */
function forcedLanguage(): Lang | null {
  const v = process.env.EXPO_PUBLIC_FORCE_LOCALE;
  return v && (SUPPORTED_LANGUAGES as readonly string[]).includes(v) ? (v as Lang) : null;
}

/** 사용자가 설정에서 고른 언어(null = 기기 설정 따르기). */
let userPref: Lang | null = null;

export function setUserLanguage(lang: Lang | null): void {
  userPref = lang;
}

export function detectLanguage(): Lang {
  return forcedLanguage() ?? userPref ?? resolveLanguage(getLocales());
}

/** 기기 지역(KR 등). 알 수 없으면 null. */
export function deviceRegion(): string | null {
  return getLocales()[0]?.regionCode?.toUpperCase() ?? null;
}

const instance = createInstance();
void instance.init({
  resources: { ko: { translation: ko }, en: { translation: en }, ja: { translation: ja }, es: { translation: es } },
  lng: detectLanguage(),
  fallbackLng: FALLBACK_LANGUAGE,
  supportedLngs: [...SUPPORTED_LANGUAGES],
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

export const i18n = instance;

/** 번역. 키는 'namespace.key'. 복수형은 `_one`/`_other` 키 + { count }. */
export function t(key: string, options?: Record<string, unknown>): string {
  return instance.t(key, options as never) as unknown as string;
}

export function currentLocale(): Lang {
  const l = instance.language;
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(l) ? (l as Lang) : FALLBACK_LANGUAGE;
}

/** 기기 언어가 바뀌었으면(OS 설정 변경 후 포그라운드 복귀) 반영한다. 바뀌었으면 true. */
export function syncLanguageWithDevice(): boolean {
  if (userPref) return false; // 명시 선택 중에는 기기 언어 변경을 무시
  const next = detectLanguage();
  if (next === currentLocale()) return false;
  void instance.changeLanguage(next);
  return true;
}

/** 설정에서 고른 언어를 적용('system' 이면 기기 언어). 실효 언어가 바뀌었으면 true. */
export function applyLanguagePref(pref: 'system' | Lang): boolean {
  setUserLanguage(pref === 'system' ? null : pref);
  const next = detectLanguage();
  if (next === currentLocale()) return false;
  void instance.changeLanguage(next);
  return true;
}

/** `{ a: t('prefix.a'), ... }` 처럼 읽히지만 접근 시점에 번역하는 객체(언어 변경에도 안전). */
export function lazyLabels<K extends string>(prefix: string, keys: readonly K[]): Record<K, string> {
  const o = {} as Record<K, string>;
  for (const k of keys) Object.defineProperty(o, k, { enumerable: true, get: () => t(`${prefix}.${k}`) });
  return o;
}
