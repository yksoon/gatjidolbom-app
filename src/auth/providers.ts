import { Platform } from 'react-native';
import { t } from '@/i18n';

export type ProviderId = 'apple' | 'kakao' | 'naver' | 'google';

export interface ProviderInfo {
  id: ProviderId;
  /** 안내 문구에 쓰는 이름 */
  name: string;
  label: string;
  bg: string;
  fg: string;
  border?: string;
}

/** 브랜드 가이드: Apple 블랙 / 카카오 #FEE500 + 검정 85% / 네이버 #03C75A 흰 글씨 / Google 흰 배경 + 테두리. 버튼 높이 48px. */
const provider = (id: ProviderId, bg: string, fg: string, border?: string): ProviderInfo => ({
  id,
  get name() { return t(`auth.provider_${id}`); },
  get label() { return t('auth.continueWith', { name: t(`auth.provider_${id}`) }); },
  bg,
  fg,
  border,
});
export const PROVIDERS: ProviderInfo[] = [
  provider('apple', '#000000', '#FFFFFF'),
  provider('kakao', '#FEE500', 'rgba(0,0,0,0.85)'),
  provider('naver', '#03C75A', '#FFFFFF'),
  provider('google', '#FFFFFF', '#1F1F1F', '#DADCE0'),
];

/** 한국어 기기·한국 지역이면 카카오·네이버를 기본 노출하고, 그 외에는 Apple·Google·이메일만 앞에 둔다(카카오·네이버는 접힘). */
export function isKoreanAudience(language: string, region: string | null | undefined): boolean {
  return language === 'ko' || (region ?? '').toUpperCase() === 'KR';
}

/** 접힘 링크 뒤로 숨기는 제공자(해외 사용자의 기본 화면에서 뺀다). */
export const KOREA_ONLY_PROVIDERS: ProviderId[] = ['kakao', 'naver'];

export function splitProvidersForAudience(audienceIsKorean: boolean): { primary: ProviderInfo[]; more: ProviderInfo[] } {
  if (audienceIsKorean) return { primary: PROVIDERS, more: [] };
  return { primary: PROVIDERS.filter((p) => !KOREA_ONLY_PROVIDERS.includes(p.id)), more: PROVIDERS.filter((p) => KOREA_ONLY_PROVIDERS.includes(p.id)) };
}

export interface AuthEnv {
  EXPO_PUBLIC_AUTH_APPLE_ENABLED?: string;
  EXPO_PUBLIC_AUTH_KAKAO_ENABLED?: string;
  EXPO_PUBLIC_AUTH_NAVER_ENABLED?: string;
  EXPO_PUBLIC_AUTH_GOOGLE_ENABLED?: string;
  EXPO_PUBLIC_NAVER_CLIENT_ID?: string;
  EXPO_PUBLIC_KAKAO_REST_KEY?: string;
}

/** Expo 정적 치환을 위해 process.env.EXPO_PUBLIC_* 를 직접 참조한다. */
export function readAuthEnv(): AuthEnv {
  return {
    EXPO_PUBLIC_AUTH_APPLE_ENABLED: process.env.EXPO_PUBLIC_AUTH_APPLE_ENABLED,
    EXPO_PUBLIC_AUTH_KAKAO_ENABLED: process.env.EXPO_PUBLIC_AUTH_KAKAO_ENABLED,
    EXPO_PUBLIC_AUTH_NAVER_ENABLED: process.env.EXPO_PUBLIC_AUTH_NAVER_ENABLED,
    EXPO_PUBLIC_AUTH_GOOGLE_ENABLED: process.env.EXPO_PUBLIC_AUTH_GOOGLE_ENABLED,
    EXPO_PUBLIC_NAVER_CLIENT_ID: process.env.EXPO_PUBLIC_NAVER_CLIENT_ID,
    EXPO_PUBLIC_KAKAO_REST_KEY: process.env.EXPO_PUBLIC_KAKAO_REST_KEY,
  };
}

const flagOn = (v?: string) => v === 'true' || v === '1';

/** iOS 네이티브는 Apple 로그인이 항상 켜져 있다(entitlement + 네이티브 SDK). 웹/Android 는 env 플래그 기준. */
export function isProviderEnabled(id: ProviderId, env: AuthEnv, os: string = Platform.OS): boolean {
  switch (id) {
    case 'apple': return os === 'ios' || flagOn(env.EXPO_PUBLIC_AUTH_APPLE_ENABLED);
    case 'kakao': return flagOn(env.EXPO_PUBLIC_AUTH_KAKAO_ENABLED) && (os !== 'web' || !!env.EXPO_PUBLIC_KAKAO_REST_KEY); // 웹은 REST 키로 직접 authorize(이메일만)
    case 'google': return flagOn(env.EXPO_PUBLIC_AUTH_GOOGLE_ENABLED);
    case 'naver': return flagOn(env.EXPO_PUBLIC_AUTH_NAVER_ENABLED) && !!env.EXPO_PUBLIC_NAVER_CLIENT_ID;
  }
}

export const msgServerOff = (): string => t('auth.serverOff');

/** 누르면 안내해야 하는 사유. null 이면 진행 가능. */
export function loginBlockReason(id: ProviderId, opts: { serverConfigured: boolean; env: AuthEnv; os?: string }): string | null {
  if (!opts.serverConfigured) return msgServerOff();
  if (!isProviderEnabled(id, opts.env, opts.os)) {
    const name = PROVIDERS.find((p) => p.id === id)?.name ?? id;
    return t('auth.keyMissing', { name });
  }
  return null;
}
