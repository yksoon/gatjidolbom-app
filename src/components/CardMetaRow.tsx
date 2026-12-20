import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from './ui';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

/** 카드 헤더 한 줄: [시간(고정 최소 폭, 줄지 않음)] + [카테고리 칩(한 줄 말줄임)]. 상태 배지는 넣지 않는다. */
export function CardMetaRow({ time, category, emphasized, testID }: { time: string; category: string; emphasized?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} testID={testID}>
      <Text style={[styles.time, { color: emphasized ? colors.primary : colors.textSoft }]} numberOfLines={1}>{time}</Text>
      <View style={styles.chip}>
        <Badge tone="honey" square label={category} numberOfLines={1} />
      </View>
    </View>
  );
}

const makeStyles = (_: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 8 },
  time: { fontSize: 15, lineHeight: 20, fontWeight: '800', minWidth: 48, flexShrink: 0, fontVariant: ['tabular-nums'] },
  chip: { flexShrink: 1, minWidth: 0 },
});
