import React from 'react';
import { View } from 'react-native';
import { Card, Chip, H2, Soft } from '@/components/ui';
import { THEME_MODES, isSystemThemeSupported, useThemeStore, type ThemeMode } from '@/theme';

const THEME_LABEL: Record<ThemeMode, string> = { system: '시스템', light: '라이트', dark: '다크' };

/** 화면 테마(시스템/라이트/다크). 선택값은 이 기기에만 저장된다. */
export function ThemeCard() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const modes = THEME_MODES.filter((m) => m !== 'system' || isSystemThemeSupported());
  return (
    <Card>
      <H2>화면 테마</H2>
      <Soft>이 기기에서만 적용돼요. 다크는 눈이 편한 따뜻한 색으로 보여 드려요.</Soft>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }} testID="theme-options">
        {modes.map((m) => <Chip key={m} testID={`theme-${m}`} label={THEME_LABEL[m]} selected={mode === m} onPress={() => void setMode(m)} />)}
      </View>
    </Card>
  );
}
