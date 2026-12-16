import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CopyButton } from '@/components/CopyButton';
import { useAdConsent } from '@/store/useAdConsent';
import { useAdStatus } from '@/store/useAdStatus';
import { usePlan } from '@/store/selectors';
import { radius, touch, useThemedStyles, type Theme } from '@/theme';
import { MAX_AD_RETRIES } from '@/utils/adRetry';
import { getAppVersionLabel } from '@/utils/appVersion';
import { buildAdDiagLines } from '@/utils/adStatus';
import { otaInfo } from '@/utils/ota';
import { t } from '@/i18n';

/** 설정 > 앱 버전 길게 누르기로만 열리는 숨은 광고 진단(메모리 값만, 저장·전송 없음). */
export function AdDiagModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const plan = usePlan();
  const s = useAdStatus();
  const consentStatus = useAdConsent((c) => c.consentStatus);
  if (!visible) return null;
  let ota: ReturnType<typeof otaInfo> = null;
  try { ota = otaInfo(); } catch {}
  const lines = Platform.OS === 'web'
    ? [t('adDiag.webNoAds')]
    : buildAdDiagLines({
        showAds: plan.showAds,
        initState: s.initState,
        status: s,
        retryCount: s.retryCount,
        maxRetries: MAX_AD_RETRIES,
        platform: Platform.OS,
        appVersion: getAppVersionLabel(),
        runtime: ota?.runtime ?? null,
        updateId: ota?.updateId ?? null,
      }).concat(t('adDiag.consent', { v: consentStatus }));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.box} testID="ad-diag-modal">
          <Text style={styles.title}>{t('adDiag.title')}</Text>
          {lines.map((l, i) => <Text key={i} style={styles.line} testID={`ad-diag-line-${i}`} selectable>{l}</Text>)}
          <CopyButton text={lines.join('\n')} label={t('common.copy')} testID="ad-diag-copy" />
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.close} testID="ad-diag-close">
            <Text style={styles.closeText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', padding: 24 },
  box: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 6 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 4 },
  line: { fontSize: 13, color: colors.text },
  close: { minHeight: touch.min, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
