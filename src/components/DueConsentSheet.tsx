import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet, Soft } from './ui';
import { policyUrl } from '@/constants';
import { radius, touch, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/**
 * 출산 예정일(미래 날짜) 명시적 동의 시트. 동의·거부 버튼은 같은 크기·같은 시각 비중(다크 패턴 금지).
 * mode 'new': 저장 직전 동의, 'existing': 이미 저장된 예정일 확인. 광고·배너 없음.
 */
export function DueConsentSheet({ visible, mode, busy, error, onAgree, onDecline, onClose }: {
  visible: boolean; mode: 'new' | 'existing'; busy?: boolean; error?: string | null;
  onAgree: () => void; onDecline: () => void; onClose: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="due-consent-sheet" title={t('dueConsent.title')}>
      <Text style={styles.body}>{mode === 'existing' ? t('dueConsent.existingBody') : t('dueConsent.body')}</Text>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(policyUrl('privacy'))} testID="due-consent-policy">
        <Text style={styles.link}>{t('dueConsent.policyLink')}</Text>
      </Pressable>
      {error ? <Soft testID="due-consent-error">{error}</Soft> : null}
      <View style={styles.row}>
        <Pressable testID="due-consent-decline" accessibilityRole="button" disabled={busy} onPress={onDecline} style={styles.btn}>
          <Text style={styles.btnText}>{mode === 'existing' ? t('dueConsent.declineDelete') : t('dueConsent.decline')}</Text>
        </Pressable>
        <Pressable testID="due-consent-agree" accessibilityRole="button" disabled={busy} onPress={onAgree} style={styles.btn}>
          <Text style={styles.btnText}>{mode === 'existing' ? t('dueConsent.agreeKeep') : t('dueConsent.agree')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  body: { fontSize: 14, lineHeight: 21, color: colors.text },
  link: { fontSize: 13, color: colors.primary, textDecorationLine: 'underline', minHeight: touch.min - 12 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, minHeight: touch.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.card },
  btnText: { fontSize: 14, fontWeight: '800', color: colors.primary, textAlign: 'center' },
});
