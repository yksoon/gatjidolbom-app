import { Platform } from 'react-native';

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
export const PROVIDERS: ProviderInfo[] = [
  { id: 'apple', name: 'Apple', label: 'Apple로 계속하기', bg: '#000000', fg: '#FFFFFF' },
  { id: 'kakao', name: '카카오', label: '카카오로 계속하기', bg: '#FEE500', fg: 'rgba(0,0,0,0.85)' },
  { id: 'naver', name: '네이버', label: '네이버로 계속하기', bg: '#03C75A', fg: '#FFFFFF' },
  { id: 'google', name: 'Google', label: 'Google로 계속하기', bg: '#FFFFFF', fg: '#1F1F1F', border: '#DADCE0' },
];

export interface AuthEnv {
  EXPO_PUBLIC_AUTH_APPLE_ENABLED?: string;
  EXPO_PUBLIC_AUTH_KAKAO_ENABLED?: string;
  EXPO_PUBLIC_AUTH_NAVER_ENABLED?: string;
  EXPO_PUBLIC_AUTH_GOOGLE_ENABLED?: string;
  EXPO_PUBLIC_NAVER_CLIENT_ID?: string;
}

/** Expo 정적 치환을 위해 process.env.EXPO_PUBLIC_* 를 직접 참조한다. */
export function readAuthEnv(): AuthEnv {
  return {
    EXPO_PUBLIC_AUTH_APPLE_ENABLED: process.env.EXPO_PUBLIC_AUTH_APPLE_ENABLED,
    EXPO_PUBLIC_AUTH_KAKAO_ENABLED: process.env.EXPO_PUBLIC_AUTH_KAKAO_ENABLED,
    EXPO_PUBLIC_AUTH_NAVER_ENABLED: process.env.EXPO_PUBLIC_AUTH_NAVER_ENABLED,
    EXPO_PUBLIC_AUTH_GOOGLE_ENABLED: process.env.EXPO_PUBLIC_AUTH_GOOGLE_ENABLED,
    EXPO_PUBLIC_NAVER_CLIENT_ID: process.env.EXPO_PUBLIC_NAVER_CLIENT_ID,
  };
}

const flagOn = (v?: string) => v === 'true' || v === '1';

/** iOS 네이티브는 Apple 로그인이 항상 켜져 있다(entitlement + 네이티브 SDK). 웹/Android 는 env 플래그 기준. */
export function isProviderEnabled(id: ProviderId, env: AuthEnv, os: string = Platform.OS): boolean {
  switch (id) {
    case 'apple': return os === 'ios' || flagOn(env.EXPO_PUBLIC_AUTH_APPLE_ENABLED);
    case 'kakao': return flagOn(env.EXPO_PUBLIC_AUTH_KAKAO_ENABLED);
    case 'google': return flagOn(env.EXPO_PUBLIC_AUTH_GOOGLE_ENABLED);
    case 'naver': return flagOn(env.EXPO_PUBLIC_AUTH_NAVER_ENABLED) && !!env.EXPO_PUBLIC_NAVER_CLIENT_ID;
  }
}

export const MSG_SERVER_OFF = '아직 서버가 연결되지 않았어요. 지금은 데모로 둘러볼 수 있어요.';

/** 누르면 안내해야 하는 사유. null 이면 진행 가능. */
export function loginBlockReason(id: ProviderId, opts: { serverConfigured: boolean; env: AuthEnv; os?: string }): string | null {
  if (!opts.serverConfigured) return MSG_SERVER_OFF;
  if (!isProviderEnabled(id, opts.env, opts.os)) {
    const name = PROVIDERS.find((p) => p.id === id)?.name ?? id;
    return `아직 ${name} 로그인 키가 연결되지 않았어요.`;
  }
  return null;
}
