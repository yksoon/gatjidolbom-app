import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Badge, Button, Card, Chip, H1, H2, Screen, Soft } from '@/components/ui';
import { addDaysKey, dateKey, dowOfKey, DOW_LABEL } from '@/domain/kst';
import { itemsForDate } from '@/domain/schedule';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, type Category, type ScheduleType } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { colors, radius } from '@/theme';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function CalendarScreen() {
  const { schedule = [], addSchedule, setScheduleActive } = useApp();
  const todayKey = dateKey(new Date());
  const [selected, setSelected] = useState(todayKey);
  const [open, setOpen] = useState(false);

  const weekStart = addDaysKey(selected, -dowOfKey(selected));
  const week = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i));
  const items = useMemo(() => itemsForDate(schedule, selected, true), [schedule, selected]);

  return (
    <Screen>
      <H1>우리 가족 캘린더</H1>
      <Card>
        <View style={styles.weekNav}>
          <Button label="‹ 지난주" tone="ghost" onPress={() => setSelected(addDaysKey(selected, -7))} testID="week-prev" />
          <Soft>{weekStart.slice(5).replace('-', '/')} ~ {week[6].slice(5).replace('-', '/')}</Soft>
          <Button label="다음주 ›" tone="ghost" onPress={() => setSelected(addDaysKey(selected, 7))} testID="week-next" />
        </View>
        <View style={styles.week}>
          {week.map((k, i) => (
            <Pressable key={k} testID={`day-${k}`} onPress={() => setSelected(k)} style={[styles.cell, k === selected && styles.cellOn, k === todayKey && styles.cellToday]}>
              <Text style={[styles.dow, k === selected && { color: '#fff' }]}>{DOW_LABEL[i]}</Text>
              <Text style={[styles.day, k === selected && { color: '#fff' }]}>{Number(k.slice(8))}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <View style={styles.rowBetween}>
        <H2>{selected.slice(5).replace('-', '월 ')}일 일정</H2>
        <Button label="＋ 새 일정" onPress={() => setOpen(true)} testID="add-schedule" />
      </View>
      {items.length === 0 ? <Card><Soft>이 날은 비어 있어요. 여유로운 하루도 좋아요 🌿</Soft></Card> : null}
      {items.map((it) => (
        <Card key={it.id} style={!it.is_active && { opacity: 0.55 }}>
          <View style={styles.rowBetween}>
            <View style={{ gap: 4, flex: 1 }}>
              <Text style={styles.time}>{it.scheduled_time}</Text>
              <Text style={styles.title}>{it.title}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Badge label={`${CATEGORY_EMOJI[it.category]} ${CATEGORY_LABEL[it.category]}`} />
                <Badge tone="sand" label={it.schedule_type === 'recurring' ? `반복 · ${(it.recurrence_days ?? []).map((d) => DOW_LABEL[d]).join('')}` : '단발'} />
              </View>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Switch testID={`active-${it.id}`} value={it.is_active} onValueChange={(v) => setScheduleActive(it.id, v)} trackColor={{ true: colors.sage, false: colors.border }} />
              <Soft>{it.is_active ? '켜짐' : '꺼짐'}</Soft>
            </View>
          </View>
        </Card>
      ))}
      <AddScheduleModal visible={open} defaultDate={selected} onClose={() => setOpen(false)} onSave={async (n) => { await addSchedule(n); setOpen(false); }} />
    </Screen>
  );
}

function AddScheduleModal({ visible, defaultDate, onClose, onSave }: { visible: boolean; defaultDate: string; onClose: () => void; onSave: (n: Parameters<ReturnType<typeof useApp.getState>['addSchedule']>[0]) => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('feeding');
  const [type, setType] = useState<ScheduleType>('recurring');
  const [time, setTime] = useState('09:00');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [date, setDate] = useState(defaultDate);
  const [err, setErr] = useState<string | null>(null);

  const save = () => {
    if (!title.trim()) return setErr('일정 이름을 적어 주세요.');
    if (!TIME_RE.test(time)) return setErr('시각은 09:30 처럼 24시간 형식으로 적어 주세요.');
    if (type === 'recurring' && days.length === 0) return setErr('반복할 요일을 하나 이상 골라 주세요.');
    const d = type === 'one_off' ? date || defaultDate : null;
    if (d && !DATE_RE.test(d)) return setErr('날짜는 2026-12-24 형식으로 적어 주세요.');
    setErr(null);
    onSave({ title: title.trim(), category, schedule_type: type, scheduled_time: time, scheduled_date: d, recurrence_days: type === 'recurring' ? [...days].sort() : null });
    setTitle('');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="add-schedule-modal">
          <H2>새 일정 추가</H2>
          <TextInput testID="schedule-title" value={title} onChangeText={setTitle} placeholder="예) 저녁 이유식" placeholderTextColor={colors.textSoft} style={styles.input} />
          <Soft>카테고리</Soft>
          <View style={styles.wrap}>{CATEGORIES.map((c) => <Chip key={c} label={`${CATEGORY_EMOJI[c]} ${CATEGORY_LABEL[c]}`} selected={category === c} onPress={() => setCategory(c)} />)}</View>
          <Soft>유형</Soft>
          <View style={styles.wrap}>
            <Chip label="반복" selected={type === 'recurring'} onPress={() => setType('recurring')} testID="type-recurring" />
            <Chip label="단발" selected={type === 'one_off'} onPress={() => setType('one_off')} testID="type-one_off" />
          </View>
          <Soft>시각 (HH:mm)</Soft>
          <TextInput testID="schedule-time" value={time} onChangeText={setTime} style={styles.input} maxLength={5} />
          {type === 'recurring' ? (
            <>
              <Soft>반복 요일</Soft>
              <View style={styles.wrap}>
                {DOW_LABEL.map((l, i) => <Chip key={l} label={l} selected={days.includes(i)} onPress={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
              </View>
            </>
          ) : (
            <>
              <Soft>날짜 (YYYY-MM-DD)</Soft>
              <TextInput testID="schedule-date" value={date} onChangeText={setDate} style={styles.input} maxLength={10} />
            </>
          )}
          {err ? <Text style={{ color: colors.coralDark }}>{err}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button label="닫기" tone="ghost" onPress={onClose} /></View>
            <View style={{ flex: 1 }}><Button label="저장" onPress={save} testID="schedule-save" /></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.bg },
  cellOn: { backgroundColor: colors.sage },
  cellToday: { borderWidth: 2, borderColor: colors.coral },
  dow: { fontSize: 12, color: colors.textSoft, fontWeight: '700' },
  day: { fontSize: 17, fontWeight: '800', color: colors.text },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  time: { fontSize: 15, fontWeight: '800', color: colors.sageDark },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  backdrop: { flex: 1, backgroundColor: 'rgba(58,54,48,0.4)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { backgroundColor: colors.bg, padding: 20, gap: 8, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, width: '100%', maxWidth: 560 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, backgroundColor: colors.card, color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
