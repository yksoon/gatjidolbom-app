import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, H2, Soft } from '@/components/ui';
import { t } from '@/i18n';

/** 1.0.x iOS 사용자용 새 버전 안내. 자동 팝업·경고색 없이 오늘 탭 상단에만 둔다. */
export function UpdateNoticeCard({ onOpen, onLater }: { onOpen: () => void; onLater: () => void }) {
  return (
    <Card warm>
      <View testID="update-notice" style={styles.box}>
        <H2>{t('updateNotice.title')}</H2>
        <Soft>{t('updateNotice.body')}</Soft>
        <View style={styles.row}>
          <Button label={t('updateNotice.open')} icon="arrow-up-circle-outline" onPress={onOpen} testID="update-notice-open" />
          <Button label={t('updateNotice.later')} tone="ghost" onPress={onLater} testID="update-notice-later" />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
