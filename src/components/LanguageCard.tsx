import React from 'react';
import { View } from 'react-native';
import { Card, Chip, H2, Soft } from '@/components/ui';
import { LANGUAGE_PREFS, useLanguageStore } from '@/i18n/languagePref';
import { t, type Lang } from '@/i18n';

/** 언어명은 번역하지 않는 고유 표기(어느 언어 화면에서도 자기 언어를 찾을 수 있게). */
export const LANGUAGE_NAMES: Record<Lang, string> = { ko: '한국어', en: 'English', ja: '日本語', es: 'Español' };

/** 앱 언어(기기 설정 따르기/한국어/English/日本語/Español). 선택값은 이 기기에만 저장된다. */
export function LanguageCard() {
  const pref = useLanguageStore((s) => s.pref);
  const setPref = useLanguageStore((s) => s.setPref);
  return (
    <Card>
      <H2>{t('settings.languageTitle')}</H2>
      <Soft>{t('settings.languageDesc')}</Soft>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }} testID="language-options">
        {LANGUAGE_PREFS.map((p) => (
          <Chip
            key={p}
            testID={`language-${p}`}
            label={p === 'system' ? t('settings.language_system') : LANGUAGE_NAMES[p]}
            accessibilityLanguage={p === 'system' ? undefined : p}
            selected={pref === p}
            onPress={() => void setPref(p)}
          />
        ))}
      </View>
    </Card>
  );
}
