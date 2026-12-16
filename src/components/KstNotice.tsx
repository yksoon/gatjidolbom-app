import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isDeviceOutsideSpaceZone } from '@/domain/kst';
import { t } from '@/i18n';
import { useApp } from '@/store/useApp';
import { useThemedStyles, type Theme } from '@/theme';

/** 기기 시간대가 공간 시간대와 다를 때만 보이는 한 줄 안내(시각은 공간 시간대 기준). */
export function KstNotice({ zone }: { zone?: string }) {
  const styles = useThemedStyles(makeStyles);
  const spaceZone = useApp((s) => s.space?.time_zone) || 'Asia/Seoul';
  if (!isDeviceOutsideSpaceZone(zone, spaceZone)) return null;
  return (
    <View style={styles.wrap} testID="kst-notice">
      <Text style={styles.text}>{t('common.timesInSpaceZone', { zone: spaceZone })}</Text>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  wrap: { paddingVertical: 2 },
  text: { fontSize: 12, color: colors.textSoft },
});
