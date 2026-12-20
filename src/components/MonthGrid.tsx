import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, IconButton } from './ui';
import { dowOfKey, parseDateKey } from '@/domain/kst';
import { formatYearMonth, weekdayShortNames } from '@/i18n/format';
import { radius, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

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

/**
 * 돌봄 기록 월간 달력. 기록이 있는 날에만 점을 찍는다(개수·양 표현 없음).
 * isDisabled(key)가 true 인 날(미래·무료 30일 이전)은 흐리게 보이고 선택할 수 없다.
 * onMonthChange(delta)가 있으면 ‹ › 가 달을 옮기고(없으면 선택일을 옮긴다), canPrev/canNext 로 이동을 막는다.
 */
export function MonthGrid({ selected, month, todayKey, marked, isDisabled, onSelect, onMonth, canPrev = true, canNext = true, disabledReasons = false }: {
  /** true 면 막힌 ‹ › 의 접근성 라벨에 이유를 붙인다(기록 달력 전용). */
  disabledReasons?: boolean;
  selected: string; /** 보여 줄 달 'YYYY-MM'(없으면 selected 의 달) */ month?: string; todayKey: string; marked: Set<string>; isDisabled?: (key: string) => boolean;
  onSelect: (key: string) => void;
  /** 달 이동. 보는 달(selected 기준)을 바꾸되 날짜 선택은 호출 측이 정한다. */
  onMonth?: (delta: number) => void; canPrev?: boolean; canNext?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [year, mon] = month ? month.split('-').map(Number) : (() => { const p = parseDateKey(selected); return [p.year, p.month]; })();
  const first = `${year}-${pad(mon)}-01`;
  const days = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const lead = dowOfKey(first);
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(mon)}-${pad(i + 1)}`)];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  return (
    <Card>
      <View style={styles.nav}>
        <IconButton name="chevron-back" label={canPrev || !disabledReasons ? t('calendar.prevMonth') : t('records.monthPrevDisabled')} onPress={() => (onMonth ? onMonth(-1) : onSelect(shiftMonthKey(selected, -1)))} testID="month-prev" color={canPrev ? colors.primary : colors.warmGray} disabled={!canPrev} />
        <Text style={styles.title} testID="month-title" accessibilityRole="header" accessibilityLiveRegion="polite">{formatYearMonth(year, mon)}</Text>
        <IconButton name="chevron-forward" label={canNext || !disabledReasons ? t('calendar.nextMonth') : t('records.monthNextDisabled')} onPress={() => (onMonth ? onMonth(1) : onSelect(shiftMonthKey(selected, 1)))} testID="month-next" color={canNext ? colors.primary : colors.warmGray} disabled={!canNext} />
      </View>
      <View style={styles.row}>
        {weekdayShortNames().map((d) => <Text key={d} style={styles.dow}>{d}</Text>)}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={styles.row}>
          {r.map((k, ci) => {
            if (!k) return <View key={ci} style={styles.cell} />;
            const on = k === selected;
            const has = marked.has(k);
            const off = isDisabled?.(k) ?? false;
            const day = Number(k.slice(8));
            return (
              <Pressable key={k} testID={`month-day-${k}`} accessibilityRole="button" accessibilityLabel={has ? t('records.hasRecordA11y', { day }) : t('calendar.dayNumber', { day })} accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => onSelect(k)} style={[styles.cell, styles.day, on && styles.dayOn, off && styles.dayOff]}>
                <Text style={[styles.dayText, k === todayKey && styles.todayText, off && { color: colors.textSoft }, on && { color: colors.onPrimary }]}>{day}</Text>
                <View style={styles.dots}>
                  <View testID={has ? `month-mark-${k}` : undefined} style={[styles.dot, has && { backgroundColor: on ? colors.onPrimary : colors.primary }]} />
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
  dayOff: { opacity: 0.45 },
  dayOn: { backgroundColor: colors.primary },
  dayText: { fontSize: 15, fontWeight: '700', color: colors.text },
  todayText: { color: colors.primary, fontWeight: '900' },
  dots: { flexDirection: 'row', gap: 3, marginTop: 3 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
});
