import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from './ui';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

/** 카드 헤더 한 줄: 시간(왼쪽, 최대 2줄) · 칩(오른쪽 끝 고정, 한 줄). 상태 배지는 넣지 않는다. */
export function CardMetaRow({ time, category, emphasized, testID }: { time: string; category: string; emphasized?: boolean; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} testID={testID}>
      <Text style={[styles.time, { color: emphasized ? colors.primary : colors.textSoft }]} numberOfLines={2}>{time}</Text>
      <View style={styles.chip} testID="card-meta-chip">
        <Badge tone="honey" square label={category} numberOfLines={1} />
      </View>
    </View>
  );
}

const makeStyles = (_: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'flex-start', gap: 8 },
  time: { flex: 1, flexShrink: 1, minWidth: 48, fontSize: 15, lineHeight: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chip: { marginLeft: 'auto', flexShrink: 1, maxWidth: '50%', minHeight: 20, justifyContent: 'center' },
});
