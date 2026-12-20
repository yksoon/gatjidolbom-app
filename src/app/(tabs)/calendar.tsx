import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, H1, H2, Screen, Soft } from '@/components/ui';
import { ScheduleSheet } from '@/components/ScheduleSheet';
import { ScheduleRow } from '@/components/ScheduleRow';
import { TodoSection } from '@/components/TodoSection';
import { useTodoSections } from '@/hooks/useTodoSections';
import { formatDayWithDow } from '@/i18n/format';
import { addDaysKey } from '@/domain/kst';
import type { ScheduleItem } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** '할 일' 탭(라우트 파일명은 calendar 유지): 앞으로의 일정 관리. 기록·완료 표시는 돌봄 기록 탭에서만 본다. */
export default function TodoScreen() {
  const { schedule = [], members = [], addSchedule, setScheduleActive, updateSchedule, deleteSchedule, pullRefresh, refreshing } = useApp();
  const styles = useThemedStyles(makeStyles);
  const { split } = useLayoutMode();
  const todayKey = useToday((s) => s.todayKey);
  const { recurring, upcoming, resting } = useTodoSections(schedule, todayKey);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const upcomingCount = upcoming.reduce((n, g) => n + g.items.length, 0);
  const empty = recurring.length + upcomingCount + resting.length === 0;

  const dayLabel = (date: string) => {
    const full = formatDayWithDow(date);
    if (date === todayKey) return `${t('todo.dayToday')} · ${full}`;
    if (date === addDaysKey(todayKey, 1)) return `${t('todo.dayTomorrow')} · ${full}`;
    return full;
  };
  const openNew = () => { setEditing(null); setOpen(true); };

  const row = (it: ScheduleItem) => (
    <ScheduleRow key={it.id} item={it} onEdit={() => { setEditing(it); setOpen(true); }} onToggle={(v) => setScheduleActive(it.id, v)} members={members} />
  );
  const recurringSection = (
    <TodoSection title={t('todo.sectionRecurring')} count={recurring.length} testID="todo-recurring">{recurring.map(row)}</TodoSection>
  );
  const upcomingSection = (
    <TodoSection title={t('todo.sectionUpcoming')} count={upcomingCount} testID="todo-upcoming">
      {upcoming.map((g) => (
        <View key={g.date} style={styles.group} testID={`todo-date-${g.date}`}>
          <View accessibilityRole="header">
            {g.date === todayKey || g.date === addDaysKey(todayKey, 1)
              ? <Text style={styles.dayNear}>{dayLabel(g.date)}</Text>
              : <Soft>{dayLabel(g.date)}</Soft>}
          </View>
          {g.items.map(row)}
        </View>
      ))}
    </TodoSection>
  );
  const restingSection = (
    <TodoSection title={t('todo.sectionResting')} count={resting.length} testID="todo-resting" collapsible collapsed={!restOpen} onToggle={() => setRestOpen((v) => !v)}>
      {resting.map(row)}
    </TodoSection>
  );
  const header = (
    <View style={styles.rowBetween}>
      <H1>{t('todo.title')}</H1>
      <Button label={t('todo.new')} icon="add" onPress={openNew} testID="add-schedule" />
    </View>
  );

  return (
    <Screen
      banner
      onRefresh={pullRefresh}
      refreshing={refreshing}
      aside={split ? <>{header}{recurring.length ? recurringSection : null}</> : undefined}
    >
      {!split ? header : null}
      {empty ? <Card><H2>{t('todo.empty')}</H2><Soft testID="todo-empty">{t('todo.emptyHint')}</Soft><Button label={t('todo.addFirst')} icon="add" onPress={openNew} testID="add-schedule-empty" /></Card> : null}
      {!split && recurring.length ? recurringSection : null}
      {upcomingCount ? upcomingSection : null}
      {resting.length ? restingSection : null}
      <ScheduleSheet
        visible={open}
        item={editing}
        defaultDate={todayKey}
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
  dayNear: { fontSize: 14, fontWeight: '800', color: colors.primary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  group: { gap: 8 },
});
