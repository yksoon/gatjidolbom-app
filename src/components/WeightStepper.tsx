import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from './ui';
import { WEIGHT_MAX, WEIGHT_MIN } from '@/domain/weights';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** -/+ 0.1 스테퍼 (0.5~3.0). 버튼은 44px 이상. */
export function WeightStepper({ value, onDec, onInc, testID, big }: { value: number; onDec: () => void; onInc: () => void; testID: string; big?: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <IconButton testID={`${testID}-dec`} name="remove" label={t('settings.decrease')} onPress={value <= WEIGHT_MIN ? undefined : onDec} color={colors.primary} bg={colors.sageSoft} size={22} />
      <Text testID={`${testID}-value`} style={[styles.value, big && { fontSize: 22, width: 68 }]}>×{value.toFixed(1)}</Text>
      <IconButton testID={`${testID}-inc`} name="add" label={t('settings.increase')} onPress={value >= WEIGHT_MAX ? undefined : onInc} color={colors.primary} bg={colors.sageSoft} size={22} />
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { width: 56, textAlign: 'center', fontWeight: '800', color: colors.text, fontSize: 16, minHeight: touch.min / 2 },
});
