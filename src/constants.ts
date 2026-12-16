import Constants from 'expo-constants';
import { currentLocale, t } from '@/i18n';

const extra = (Constants.expoConfig?.extra ?? {}) as { policyUrls?: Record<string, string> };

export const POLICY_URLS = {
  home: extra.policyUrls?.home ?? 'https://yksoon.github.io/gatjidolbom/',
  privacy: extra.policyUrls?.privacy ?? 'https://yksoon.github.io/gatjidolbom/privacy.html',
  terms: extra.policyUrls?.terms ?? 'https://yksoon.github.io/gatjidolbom/terms.html',
};

export type PolicyKind = 'privacy' | 'terms';
const POLICY_BASE = 'https://yksoon.github.io/gatjidolbom/';

/** 기기 언어별 방침/약관 URL. ko 는 `privacy.html`, en·ja·es 는 `privacy.<lang>.html`, 미지원 언어는 en. */
export function policyUrl(kind: PolicyKind, lang: string = currentLocale()): string {
  const l = lang === 'ko' || lang === 'ja' || lang === 'es' ? lang : 'en';
  const ko = POLICY_URLS[kind];
  if (l === 'ko') return ko;
  const base = ko.endsWith(`${kind}.html`) ? ko.slice(0, -`${kind}.html`.length) : POLICY_BASE;
  return `${base}${kind}.${l}.html`;
}

/** 위젯(iOS: com.yksoon.gatjidolbom.widget)과 공유하는 App Group */
export const APP_GROUP = 'group.com.yksoon.gatjidolbom';
export const bannerCopy = (): string => t('contribution.bannerCopy');
