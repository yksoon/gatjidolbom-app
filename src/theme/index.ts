import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, type Palette } from './palettes';
import { useThemeStore } from './themeStore';

export { darkColors, lightColors, type Palette } from './palettes';
export { THEME_KEY, THEME_MODES, defaultThemeMode, isSystemThemeSupported, parseThemeMode, useThemeStore, type ThemeMode } from './themeStore';
export { contrastRatio, luminance } from './contrast';

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
/** 터치 영역 토큰: 모든 주요 버튼은 최소 44px, 핵심 액션은 48px */
export const touch = { min: 44, comfy: 48 };

export type Scheme = 'light' | 'dark';

/** 그림자: 라이트는 부드러운 그림자, 다크는 그림자를 거의 없애고 테두리(border)가 경계를 맡는다. */
export function makeShadow(scheme: Scheme) {
  return scheme === 'dark'
    ? ({ card: {}, lifted: { boxShadow: '0 6px 16px rgba(12,9,6,0.4)', elevation: 4 }, hero: {} } as const)
    : ({
        card: { boxShadow: '0 2px 8px rgba(58,54,48,0.06)' },
        lifted: { boxShadow: '0 6px 16px rgba(61,107,88,0.18)', elevation: 4 },
        hero: { boxShadow: '0 4px 14px rgba(58,54,48,0.08)' },
      } as const);
}

export interface Theme {
  scheme: Scheme;
  isDark: boolean;
  colors: Palette;
  shadow: ReturnType<typeof makeShadow>;
  /** TextInput.keyboardAppearance */
  keyboardAppearance: 'light' | 'dark';
  /** expo-status-bar 글자색: 어두운 배경이면 밝은 글자 */
  statusBarStyle: 'light' | 'dark';
}

export function buildTheme(scheme: Scheme): Theme {
  const dark = scheme === 'dark';
  return {
    scheme,
    isDark: dark,
    colors: dark ? darkColors : lightColors,
    shadow: makeShadow(scheme),
    keyboardAppearance: scheme,
    statusBarStyle: dark ? 'light' : 'dark',
  };
}
const LIGHT = buildTheme('light');
const DARK = buildTheme('dark');

/** 선택 모드와 시스템 설정으로 최종 스킴 결정. */
export function resolveScheme(mode: 'system' | 'light' | 'dark', system: string | null | undefined): Scheme {
  if (mode === 'system') return system === 'dark' ? 'dark' : 'light';
  return mode;
}

/** 모든 색·그림자는 이 훅의 토큰으로만 쓴다(하드코딩 금지). */
export function useTheme(): Theme {
  const mode = useThemeStore((s) => s.mode);
  const system = useColorScheme();
  return resolveScheme(mode, system) === 'dark' ? DARK : LIGHT;
}

/** StyleSheet 를 테마별로 한 번만 만든다. makeStyles 는 모듈 최상위에 `(t: Theme) => StyleSheet.create({...})` 로 둔다. */
export function useThemedStyles<T>(make: (t: Theme) => T): T {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => make(theme), [theme]);
}
