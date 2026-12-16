import React from 'react';
import { View } from 'react-native';
import { Card, Chip, H2, Soft } from '@/components/ui';
import { THEME_MODES, useThemeStore } from '@/theme';
import { t } from '@/i18n';

/** 화면 테마(시스템/라이트/다크). 선택값은 이 기기에만 저장된다. */
export function ThemeCard() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  return (
    <Card>
      <H2>{t('settings.themeTitle')}</H2>
      <Soft>{t('settings.themeDesc')}</Soft>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }} testID="theme-options">
        {THEME_MODES.map((m) => <Chip key={m} testID={`theme-${m}`} label={t(`settings.theme_${m}`)} selected={mode === m} onPress={() => void setMode(m)} />)}
      </View>
    </Card>
  );
}
