import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, H1, H2, IconButton, Screen, Soft } from '@/components/ui';
import { MonthGrid } from '@/components/MonthGrid';
import { CategorySummary, type CategoryCount } from '@/components/CategorySummary';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { ScheduleSheet } from '@/components/ScheduleSheet';
import { ScheduleRow } from '@/components/ScheduleRow';
import { addDaysKey, dateKey, dowOfKey } from '@/domain/kst';
import { formatMonthDay, weekdayShortNames } from '@/i18n/format';
import { itemsForDate, logsForItemOnDate } from '@/domain/schedule';
import { participantsOf } from '@/domain/checkin';
import { DoneWhoLine } from '@/components/DoneWhoLine';
import { CATEGORIES, CATEGORY_LABEL, type CheckinLog, type ScheduleItem } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';
import { KstNotice } from '@/components/KstNotice';

export default function CalendarScreen() {
  const { schedule = [], logs = [], members = [], addSchedule, setScheduleActive, updateSchedule, deleteSchedule, pullRefresh, refreshing } = useApp();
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

  const monthPrefix = selected.slice(0, 7);
  const doneByItem = useMemo(() => {
    const m = new Map<string, CheckinLog[]>();
    for (const it of items) {
      const ls = logsForItemOnDate(logs, it.id, selected).slice().sort((a, b) => a.checked_at.localeCompare(b.checked_at));
      if (ls.length) m.set(it.id, ls);
    }
    return m;
  }, [items, logs, selected]);
  const quickLogs = useMemo(
    () => logs.filter((l) => l.schedule_item_id === null && dateKey(new Date(l.checked_at)) === selected).sort((a, b) => a.checked_at.localeCompare(b.checked_at)),
    [logs, selected],
  );
  // 함께 완료 기록이 있는 날(표시 중인 월[분할] 또는 주 범위만)
  const togetherDays = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (participantsOf(l).length <= 1) continue;
      const k = dateKey(new Date(l.checked_at));
      if (split ? k.startsWith(monthPrefix) : k >= weekStart && k <= week[6]) set.add(k);
    }
    return set;
  }, [logs, split, monthPrefix, weekStart, week]);

  return (
    <Screen banner onRefresh={pullRefresh} refreshing={refreshing} aside={<>
      <View style={styles.rowBetween}>
        <H1>{t('calendar.title')}</H1>
        {selected !== todayKey ? (
          <Pressable testID="go-today" accessibilityRole="button" onPress={() => setSelected(todayKey)} style={styles.todayBtn}>
            <Ionicons name="today-outline" size={16} color={colors.primary} />
            <Text style={styles.todayText}>{t('calendar.toToday')}</Text>
          </Pressable>
        ) : null}
      </View>
      <KstNotice />
      {split ? (
        <>
          <MonthGrid selected={selected} todayKey={todayKey} schedule={schedule} onSelect={setSelected} togetherDays={togetherDays} />
          <CategorySummary title={t('calendar.weekSummary')} rows={weekCounts} testID="week-summary" />
        </>
      ) : (
        <Card>
          <View style={styles.weekNav}>
            <IconButton name="chevron-back" label={t('calendar.prevWeek')} onPress={() => setSelected(addDaysKey(selected, -7))} testID="week-prev" color={colors.primary} />
            <Soft>{weekStart.slice(5).replace('-', '/')} ~ {week[6].slice(5).replace('-', '/')}</Soft>
            <IconButton name="chevron-forward" label={t('calendar.nextWeek')} onPress={() => setSelected(addDaysKey(selected, 7))} testID="week-next" color={colors.primary} />
          </View>
          <View style={styles.week}>
            {week.map((k, i) => {
              const on = k === selected;
              return (
                <Pressable key={k} testID={`day-${k}`} accessibilityLabel={`${t('calendar.dayNumber', { day: Number(k.slice(8)) })}${togetherDays.has(k) ? t('calendar.hasTogether') : ''}`} accessibilityState={{ selected: on }} onPress={() => setSelected(k)} style={[styles.cell, on && styles.cellOn]}>
                  <Text style={[styles.dow, on && { color: colors.onPrimary }]}>{weekdayShortNames()[i]}</Text>
                  <Text style={[styles.day, on && { color: colors.onPrimary }]}>{Number(k.slice(8))}</Text>
                  <View style={styles.dots}>
                    <View style={[styles.dot, k === todayKey && { backgroundColor: on ? colors.onPrimary : colors.primary }]} />
                    {togetherDays.has(k) ? <View testID={`week-together-${k}`} style={[styles.dot, { backgroundColor: on ? colors.onPrimary : colors.accent }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}
    </>}>
      <View style={styles.rowBetween}>
        <H2>{t('calendar.dayTitle', { date: formatMonthDay(selected) })}</H2>
        <Button label={t('calendar.newSchedule')} icon="add" onPress={() => { setEditing(null); setOpen(true); }} testID="add-schedule" />
      </View>
      {items.length === 0 ? <Card><Soft>{t('calendar.emptyDay')}</Soft></Card> : null}
      {items.map((it) => (
        <ScheduleRow key={it.id} item={it} onEdit={() => { setEditing(it); setOpen(true); }} onToggle={(v) => setScheduleActive(it.id, v)} doneLogs={doneByItem.get(it.id)} members={members} />
      ))}
      {quickLogs.length > 0 ? (
        <Card>
          <H2>{t('calendar.separateLogs')}</H2>
          {quickLogs.map((l) => (
            <View key={l.id} style={{ gap: 2 }}>
              <Text style={styles.quickTitle} numberOfLines={2}>{l.note ?? CATEGORY_LABEL[l.category]}</Text>
              <DoneWhoLine log={l} members={members} testID={`done-who-${l.id}`} numberOfLines={2} />
            </View>
          ))}
        </Card>
      ) : null}
      <ScheduleSheet
        visible={open}
        item={editing}
        defaultDate={selected}
        onClose={() => setOpen(false)}
        onSave={async (n) => {
          if (editing) await updateSchedule(editing.id, { title: n.title, category: n.category, scheduled_time: n.scheduled_time, scheduled_date: n.scheduled_date, recurrence_days: n.recurrence_days, window_minutes: n.window_minutes });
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
  dots: { flexDirection: 'row', gap: 3, marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  quickTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  todayBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: touch.min, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.sageSoft },
  todayText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
});
