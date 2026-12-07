import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AuthProviderKind } from '@/auth/account';
import { useTheme, type Theme } from '@/theme';

export interface ProviderBrand {
  bg: string;
  fg: string;
  border?: string;
}

/** 로그인 버튼(AuthButtons)과 설정 계정 카드가 함께 쓰는 공급자 브랜드 색. */
export const PROVIDER_BRAND: Record<AuthProviderKind, ProviderBrand> = {
  apple: { bg: '#000000', fg: '#FFFFFF' },
  kakao: { bg: '#FEE500', fg: 'rgba(0,0,0,0.85)' },
  naver: { bg: '#03C75A', fg: '#FFFFFF' },
  google: { bg: '#FFFFFF', fg: '#4285F4', border: '#DADCE0' },
  email: { bg: '#EFEAE0', fg: '#5B5346' },
  unknown: { bg: '#EFEAE0', fg: '#5B5346' },
};

/**
 * 현재 테마의 공급자 색. 브랜드 가이드 색은 유지하고, Apple 은 다크에서 흰 배경/검정 글자(Apple HIG 허용),
 * 브랜드가 없는 email/unknown 은 테마 토큰을 쓴다.
 */
export function providerBrandFor(kind: AuthProviderKind, theme: Pick<Theme, 'isDark' | 'colors'>): ProviderBrand {
  if (kind === 'apple' && theme.isDark) return { bg: '#FFFFFF', fg: '#000000' };
  if (kind === 'email' || kind === 'unknown') return { bg: theme.colors.sand, fg: theme.colors.textSoft, border: theme.isDark ? theme.colors.border : undefined };
  return PROVIDER_BRAND[kind];
}

/** 아이콘 모양 매핑 (naver 는 'N' 글자라 Ionicons 가 아님). */
export const PROVIDER_GLYPH: Record<AuthProviderKind, 'logo-apple' | 'chatbubble' | 'N' | 'logo-google' | 'mail' | 'person'> = {
  apple: 'logo-apple',
  kakao: 'chatbubble',
  naver: 'N',
  google: 'logo-google',
  email: 'mail',
  unknown: 'person',
};

/** 공급자 마크(배지 없이 글리프만). size = 글리프 크기. */
export function ProviderMark({ kind, size = 20, color }: { kind: AuthProviderKind; size?: number; color?: string }) {
  const theme = useTheme();
  const glyph = PROVIDER_GLYPH[kind];
  const fg = color ?? providerBrandFor(kind, theme).fg;
  if (glyph === 'N') return <Text style={{ color: fg, fontSize: size, fontWeight: '900', lineHeight: size + 2 }}>N</Text>;
  return <Ionicons name={glyph} size={size} color={fg} />;
}

/** 원형 브랜드 배지 (계정 카드용). */
export function ProviderIcon({ kind, size = 40 }: { kind: AuthProviderKind; size?: number }) {
  const b = providerBrandFor(kind, useTheme());
  return (
    <View
      testID={`provider-icon-${kind}`}
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: b.bg, borderColor: b.border ?? b.bg }]}
    >
      <ProviderMark kind={kind} size={Math.round(size * 0.5)} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
