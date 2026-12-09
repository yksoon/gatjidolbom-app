import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, useThemedStyles, type Palette, type Theme } from '@/theme';

/** 구성원 고정 순서 색: 첫 번째=파스텔 코랄, 두 번째=파스텔 블루 (승패 뉘앙스 없는 중립 파스텔) */
export const memberColors = (c: Palette) => [c.pastelA, c.pastelB, c.pastelC, c.pastelD];

/** 전체 members 순서 기준 index(게이지와 동일). 없으면 -1 */
export const memberIndex = (members: { user_id: string }[], userId: string) => members.findIndex((m) => m.user_id === userId);

/** 구성원 index별 색 세트. idx<0(탈퇴·미확인)은 중립 세이지. */
export const memberTone = (c: Palette, idx: number) => {
  if (idx < 0) return { solid: c.warmGray, soft: c.sageSoft, line: c.sageLine };
  const i = idx % 4;
  return {
    solid: [c.pastelA, c.pastelB, c.pastelC, c.pastelD][i],
    soft: [c.memberSoftA, c.memberSoftB, c.memberSoftC, c.memberSoftD][i],
    line: [c.memberLineA, c.memberLineB, c.memberLineC, c.memberLineD][i],
  };
};

/** 구성원별 분담을 한 줄로 쌓아 보여 주는 바. 순위 정렬 없이 구성원 고정 순서. */
export function SplitBar({ parts, height = 14 }: { parts: { id: string; percent: number }[]; height?: number }) {
  const styles = useThemedStyles(makeStyles);
  const MEMBER_COLORS = memberColors(useTheme().colors);
  const empty = parts.every((p) => p.percent === 0);
  return (
    <View style={[styles.track, { height }]}>
      {empty ? null : parts.map((p, i) => (p.percent > 0 ? <View key={p.id} style={{ flex: p.percent, backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length] }} /> : null))}
    </View>
  );
}

/** 통합 밸런스 게이지: 좌(첫 구성원) % ↔ 우(둘째 구성원) %. 굵고 선명한 파스텔 바. */
export function BalanceGauge({ parts, empty }: { parts: { id: string; name: string; percent: number }[]; empty?: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const MEMBER_COLORS = memberColors(colors);
  return (
    <View style={{ gap: 8 }} testID="balance-gauge">
      <View style={styles.names}>
        {parts.map((p, i) => (
          <View key={p.id} style={styles.nameItem}>
            <View style={[styles.dot, { backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length] }]} />
            <Text style={styles.name}>{p.name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.gauge}>
        {empty ? <View style={{ flex: 1, backgroundColor: colors.sand }} /> : parts.map((p, i) => (p.percent > 0 ? (
          <View key={p.id} style={{ flex: p.percent, backgroundColor: MEMBER_COLORS[i % MEMBER_COLORS.length], justifyContent: 'center', alignItems: 'center' }}>
            {p.percent >= 14 ? <Text style={styles.pct}>{p.percent}%</Text> : null}
          </View>
        ) : null))}
      </View>
    </View>
  );
}

export function Legend({ items }: { items: { name: string; percent: number }[] }) {
  const styles = useThemedStyles(makeStyles);
  const MEMBER_COLORS = memberColors(useTheme().colors);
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

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 999, overflow: 'hidden', backgroundColor: colors.sand },
  gauge: { flexDirection: 'row', height: 36, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.sand },
  pct: { fontSize: 15, fontWeight: '800', color: colors.onPastel },
  names: { flexDirection: 'row', justifyContent: 'space-between' },
  nameItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  legend: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, color: colors.text, fontWeight: '600' },
});
