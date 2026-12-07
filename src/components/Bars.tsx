import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

export const MEMBER_COLORS = [colors.sage, colors.coral, '#E8C26B', '#8DB4D6'];

/** 구성원별 분담을 한 줄로 쌓아 보여 주는 바. 순위 정렬 없이 구성원 고정 순서. */
export function SplitBar({ parts, height = 14 }: { parts: { id: string; percent: number }[]; height?: number }) {
  const empty = parts.every((p) => p.percent === 0);
  return (
    <View style={[styles.track, { height }]}>
      {empty ? null : parts.map((p, i) => (p.percent > 0 ? <View key={p.id} style={{ flex: p.percent, backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length] }} /> : null))}
    </View>
  );
}

export function Legend({ items }: { items: { name: string; percent: number }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((m, i) => (
        <View key={m.name + i} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length] }]} />
          <Text style={styles.legendText}>{m.name} {m.percent}%</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 999, overflow: 'hidden', backgroundColor: colors.sand },
  legend: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, color: colors.text, fontWeight: '600' },
});
