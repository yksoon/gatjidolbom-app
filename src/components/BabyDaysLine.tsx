import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Soft } from './ui';
import { babyMessage } from '@/domain/babyDays';
import type { CareSpace } from '@/domain/types';
import { radius, touch, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 오늘 탭 헤더 아래 '만난 날' 감성 문구. 부부 공동 주어, 비교·순위 표현 없음. 광고와 무관한 스크롤 콘텐츠. */
export function BabyDaysLine({ space, todayKey }: { space: Pick<CareSpace, 'baby_name' | 'baby_birth_date'>; todayKey: string }) {
  const styles = useThemedStyles(makeStyles);
  const msg = babyMessage(space, todayKey);
  const paren = msg ? / \([^)]*\)$/.exec(msg.text) : null;
  if (!msg) {
    return (
      <Pressable testID="baby-days-empty" accessibilityRole="link" accessibilityLabel={t('baby.goSettingsA11y')} onPress={() => router.push('/settings')} style={styles.link}>
        <Soft>{t('baby.emptyPrompt')}</Soft>
      </Pressable>
    );
  }
  return (
    <View testID="baby-days" style={[styles.wrap, msg.highlight && styles.highlight]} accessibilityRole="text">
      <Text style={[styles.text, msg.highlight && styles.highlightText]}>
        {paren ? msg.text.slice(0, paren.index) : msg.text}
        {paren ? <Text style={styles.aux}>{paren[0]}</Text> : null}
      </Text>
      {msg.sub ? <Soft>{msg.sub}</Soft> : null}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  wrap: { gap: 2, paddingVertical: 2 },
  highlight: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentLine, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14 },
  text: { fontSize: 16, fontWeight: '700', color: colors.text },
  highlightText: { color: colors.accentText },
  aux: { fontSize: 13, fontWeight: '400', color: colors.textSoft },
  link: { minHeight: touch.min, justifyContent: 'center' },
});
