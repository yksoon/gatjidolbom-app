import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card, H1, H2, IconButton, Screen, Soft } from '@/components/ui';
import { ScheduleSheet } from '@/components/ScheduleSheet';
import { addDaysKey, dateKey, dowOfKey, DOW_LABEL } from '@/domain/kst';
import { formatRecurrence } from '@/domain/recurrence';
import { itemsForDate } from '@/domain/schedule';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { colors, radius, touch } from '@/theme';

export default function CalendarScreen() {
  const { schedule = [], addSchedule, setScheduleActive, updateSchedule, deleteSchedule } = useApp();
  const todayKey = dateKey(new Date());
  const [selected, setSelected] = useState(todayKey);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);

  const weekStart = addDaysKey(selected, -dowOfKey(selected));
  const week = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i));
  const items = itemsForDate(schedule, selected, true);

  return (
    <Screen>
      <View style={styles.rowBetween}>
        <H1>우리 가족 캘린더</H1>
        {selected !== todayKey ? (
          <Pressable testID="go-today" accessibilityRole="button" onPress={() => setSelected(todayKey)} style={styles.todayBtn}>
            <Ionicons name="today-outline" size={16} color={colors.primary} />
            <Text style={styles.todayText}>오늘로</Text>
          </Pressable>
        ) : null}
      </View>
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
                <Text style={[styles.dow, on && { color: '#fff' }]}>{DOW_LABEL[i]}</Text>
                <Text style={[styles.day, on && { color: '#fff' }]}>{Number(k.slice(8))}</Text>
                <View style={[styles.dot, k === todayKey && { backgroundColor: on ? '#fff' : colors.primary }]} />
              </Pressable>
            );
          })}
        </View>
      </Card>
      <View style={styles.rowBetween}>
        <H2>{selected.slice(5).replace('-', '월 ')}일 일정</H2>
        <Button label="새 일정" icon="add" onPress={() => { setEditing(null); setOpen(true); }} testID="add-schedule" />
      </View>
      {items.length === 0 ? <Card><Soft>이 날은 비어 있어요. 여유로운 하루도 좋아요.</Soft></Card> : null}
      {items.map((it) => (
        <Card key={it.id} style={!it.is_active && { opacity: 0.5 }}>
          <View style={styles.rowBetween}>
            <Pressable testID={`edit-${it.id}`} accessibilityRole="button" accessibilityLabel={`${it.title} 수정`} onPress={() => { setEditing(it); setOpen(true); }} style={styles.body}>
              <Text style={styles.time}>{it.scheduled_time}</Text>
              <Text style={styles.title}>{it.title}</Text>
              <View style={styles.badges}>
                <Badge tone="sand" label={`${CATEGORY_EMOJI[it.category]} ${CATEGORY_LABEL[it.category]}`} />
                {it.schedule_type === 'recurring'
                  ? <Badge tone="sage" icon="repeat" label={formatRecurrence(it.recurrence_days)} />
                  : <Badge tone="coral" icon="flag" label={`단발 · ${(it.scheduled_date ?? '').slice(5).replace('-', '/')}`} />}
              </View>
            </Pressable>
            <View style={styles.side}>
              <Ionicons name="create-outline" size={16} color={colors.warmGray} />
              <Switch testID={`active-${it.id}`} accessibilityLabel={`${it.title} 사용`} value={it.is_active} onValueChange={(v) => setScheduleActive(it.id, v)} trackColor={{ true: colors.primary, false: colors.border }} />
            </View>
          </View>
        </Card>
      ))}
      <ScheduleSheet
        visible={open}
        item={editing}
        defaultDate={selected}
        onClose={() => setOpen(false)}
        onSave={async (n) => {
          if (editing) await updateSchedule(editing.id, { title: n.title, scheduled_time: n.scheduled_time, scheduled_date: n.scheduled_date, recurrence_days: n.recurrence_days });
          else await addSchedule(n);
          setOpen(false);
        }}
        onDelete={async (id) => { await deleteSchedule(id); setOpen(false); }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  body: { flex: 1, gap: 4, minHeight: touch.min },
  badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  side: { alignItems: 'center', gap: 6 },
  time: { fontSize: 15, fontWeight: '800', color: colors.primary },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
});
