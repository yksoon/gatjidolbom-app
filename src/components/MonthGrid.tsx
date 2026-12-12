import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, IconButton } from './ui';
import { dowOfKey, DOW_LABEL, parseDateKey } from '@/domain/kst';
import { itemsForDate } from '@/domain/schedule';
import type { ScheduleItem } from '@/domain/types';
import { radius, useTheme, useThemedStyles, type Theme } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');

/** 선택일 기준으로 달을 옮긴다(일자는 그 달 말일로 보정). */
export function shiftMonthKey(key: string, delta: number): string {
  const { year, month, day } = parseDateKey(key);
  const total = year * 12 + (month - 1) + delta;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${pad(m)}-${pad(Math.min(day, last))}`;
}

/** 분할(가로) 모드 왼쪽 칸용 월간 달력. 일정이 있는 날에 점을 찍는다(기존 일정 데이터만 사용). */
export function MonthGrid({ selected, todayKey, schedule, onSelect, togetherDays }: { selected: string; todayKey: string; schedule: ScheduleItem[]; onSelect: (key: string) => void; togetherDays?: Set<string> }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { year, month } = parseDateKey(selected);
  const first = `${year}-${pad(month)}-01`;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = dowOfKey(first);
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  return (
    <Card>
      <View style={styles.nav}>
        <IconButton name="chevron-back" label="지난달" onPress={() => onSelect(shiftMonthKey(selected, -1))} testID="month-prev" color={colors.primary} />
        <Text style={styles.title} testID="month-title">{year}년 {month}월</Text>
        <IconButton name="chevron-forward" label="다음달" onPress={() => onSelect(shiftMonthKey(selected, 1))} testID="month-next" color={colors.primary} />
      </View>
      <View style={styles.row}>
        {DOW_LABEL.map((d) => <Text key={d} style={styles.dow}>{d}</Text>)}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={styles.row}>
          {r.map((k, ci) => {
            if (!k) return <View key={ci} style={styles.cell} />;
            const on = k === selected;
            const has = itemsForDate(schedule, k).length > 0;
            const together = togetherDays?.has(k) ?? false;
            return (
              <Pressable key={k} testID={`month-day-${k}`} accessibilityRole="button" accessibilityLabel={`${Number(k.slice(8))}일${together ? ', 함께한 돌봄 있음' : ''}`} accessibilityState={{ selected: on }} onPress={() => onSelect(k)} style={[styles.cell, styles.day, on && styles.dayOn]}>
                <Text style={[styles.dayText, k === todayKey && styles.todayText, on && { color: colors.onPrimary }]}>{Number(k.slice(8))}</Text>
                <View style={styles.dots}>
                  <View style={[styles.dot, has && { backgroundColor: on ? colors.onPrimary : colors.primary }]} />
                  {together ? <View testID={`month-together-${k}`} style={[styles.dot, { backgroundColor: on ? colors.onPrimary : colors.accent }]} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Card>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', gap: 4 },
  dow: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.textSoft },
  cell: { flex: 1, height: 52 },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.bg },
  dayOn: { backgroundColor: colors.primary },
  dayText: { fontSize: 15, fontWeight: '700', color: colors.text },
  todayText: { color: colors.primary, fontWeight: '900' },
  dots: { flexDirection: 'row', gap: 3, marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
});
