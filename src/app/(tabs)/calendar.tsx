import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, H1, H2, IconButton, Screen, Soft } from '@/components/ui';
import { MonthGrid } from '@/components/MonthGrid';
import { CategorySummary, type CategoryCount } from '@/components/CategorySummary';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { ScheduleSheet } from '@/components/ScheduleSheet';
import { ScheduleRow } from '@/components/ScheduleRow';
import { addDaysKey, dowOfKey, DOW_LABEL } from '@/domain/kst';
import { itemsForDate } from '@/domain/schedule';
import { CATEGORIES, type ScheduleItem } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

export default function CalendarScreen() {
  const { schedule = [], addSchedule, setScheduleActive, updateSchedule, deleteSchedule, pullRefresh, refreshing } = useApp();
  const { colors } = useTheme();
  const { split } = useLayoutMode();
  const styles = useThemedStyles(makeStyles);
  const todayKey = useToday((s) => s.todayKey);
  const [selected, setSelected] = useState(todayKey);
  const prevToday = useRef(todayKey);
  useEffect(() => {
    // 자정이 지나면, 사용자가 다른 날을 고르지 않은 경우에만 새 오늘로 옮긴다.
    const prev = prevToday.current;
    prevToday.current = todayKey;
    if (prev !== todayKey) setSelected((s) => (s === prev ? todayKey : s));
  }, [todayKey]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);

  const weekStart = addDaysKey(selected, -dowOfKey(selected));
  const week = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i));
  const items = itemsForDate(schedule, selected, true);
  // 분할 모드 왼쪽 칸용: 선택한 주의 카테고리별 일정 수(기존 일정 데이터만 사용)
  const weekCounts: CategoryCount[] = CATEGORIES.map((category) => ({
    category,
    done: 0,
    total: week.reduce((n, k) => n + itemsForDate(schedule, k).filter((i) => i.category === category).length, 0),
  }));

  return (
    <Screen banner onRefresh={pullRefresh} refreshing={refreshing} aside={<>
      <View style={styles.rowBetween}>
        <H1>우리 가족 캘린더</H1>
        {selected !== todayKey ? (
          <Pressable testID="go-today" accessibilityRole="button" onPress={() => setSelected(todayKey)} style={styles.todayBtn}>
            <Ionicons name="today-outline" size={16} color={colors.primary} />
            <Text style={styles.todayText}>오늘로</Text>
          </Pressable>
        ) : null}
      </View>
      {split ? (
        <>
          <MonthGrid selected={selected} todayKey={todayKey} schedule={schedule} onSelect={setSelected} />
          <CategorySummary title="이번 주 일정 한눈에" rows={weekCounts} testID="week-summary" />
        </>
      ) : (
        <Card>
          <View style={styles.weekNav}>
            <IconButton name="chevron-back" label="지난주" onPress={() => setSelected(addDaysKey(selected, -7))} testID="week-prev" color={colors.primary} />
            <Soft>{weekStart.slice(5).replace('-', '/')} ~ {week[6].slice(5).replace('-', '/')}</Soft>
            <IconButton name="chevron-forward" label="다음주" onPress={() => setSelected(addDaysKey(selected, 7))} testID="week-next" color={colors.primary} />
          </View>
          <View style={styles.week}>
            {week.map((k, i) => {
              const on = k === selected;
              return (
                <Pressable key={k} testID={`day-${k}`} accessibilityState={{ selected: on }} onPress={() => setSelected(k)} style={[styles.cell, on && styles.cellOn]}>
                  <Text style={[styles.dow, on && { color: colors.onPrimary }]}>{DOW_LABEL[i]}</Text>
                  <Text style={[styles.day, on && { color: colors.onPrimary }]}>{Number(k.slice(8))}</Text>
                  <View style={[styles.dot, k === todayKey && { backgroundColor: on ? colors.onPrimary : colors.primary }]} />
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}
    </>}>
      <View style={styles.rowBetween}>
        <H2>{selected.slice(5).replace('-', '월 ')}일 일정</H2>
        <Button label="새 일정" icon="add" onPress={() => { setEditing(null); setOpen(true); }} testID="add-schedule" />
      </View>
      {items.length === 0 ? <Card><Soft>이 날은 비어 있어요. 여유로운 하루도 좋아요.</Soft></Card> : null}
      {items.map((it) => (
        <ScheduleRow key={it.id} item={it} onEdit={() => { setEditing(it); setOpen(true); }} onToggle={(v) => setScheduleActive(it.id, v)} />
      ))}
      <ScheduleSheet
        visible={open}
        item={editing}
        defaultDate={selected}
        onClose={() => setOpen(false)}
        onSave={async (n) => {
          if (editing) await updateSchedule(editing.id, { title: n.title, category: n.category, scheduled_time: n.scheduled_time, scheduled_date: n.scheduled_date, recurrence_days: n.recurrence_days });
          else await addSchedule(n);
          setOpen(false);
        }}
        onDelete={async (id) => { await deleteSchedule(id); setOpen(false); }}
      />
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  cell: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.bg },
  cellOn: { backgroundColor: colors.primary },
  dow: { fontSize: 12, color: colors.textSoft, fontWeight: '700' },
  day: { fontSize: 17, fontWeight: '800', color: colors.text },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: 'transparent' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  todayBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: touch.min, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.sageSoft },
  todayText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
});
