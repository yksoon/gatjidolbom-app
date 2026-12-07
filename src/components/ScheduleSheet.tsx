import React, { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheet, Button, Chip, Soft } from './ui';
import { DOW_LABEL } from '@/domain/kst';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, type Category, type ScheduleItem, type ScheduleType } from '@/domain/types';
import type { NewSchedule } from '@/data/repository';
import { colors, touch } from '@/theme';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 새 일정 추가 / 기존 일정 수정·삭제 바텀시트. item 이 있으면 수정 모드. */
export function ScheduleSheet({ visible, item, defaultDate, onClose, onSave, onDelete }: {
  visible: boolean; item?: ScheduleItem | null; defaultDate: string; onClose: () => void;
  onSave: (n: NewSchedule) => void; onDelete?: (id: string) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID={item ? 'edit-schedule-modal' : 'add-schedule-modal'} title={item ? '일정 수정' : '새 일정 추가'}>
      {/* Modal 이 닫히면 폼이 언마운트되므로 열 때마다 초기값으로 시작한다 */}
      <ScheduleForm item={item} defaultDate={defaultDate} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </BottomSheet>
  );
}

function ScheduleForm({ item, defaultDate, onClose, onSave, onDelete }: {
  item?: ScheduleItem | null; defaultDate: string; onClose: () => void; onSave: (n: NewSchedule) => void; onDelete?: (id: string) => void;
}) {
  const editing = !!item;
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState<Category>(item?.category ?? 'feeding');
  const [type, setType] = useState<ScheduleType>(item?.schedule_type ?? 'recurring');
  const [time, setTime] = useState(item?.scheduled_time ?? '09:00');
  const [days, setDays] = useState<number[]>(item?.recurrence_days ?? [1, 2, 3, 4, 5]);
  const [date, setDate] = useState(item?.scheduled_date ?? defaultDate);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const timeRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const dateRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const save = () => {
    Keyboard.dismiss();
    if (!title.trim()) return setErr('일정 이름을 적어 주세요.');
    if (!TIME_RE.test(time)) return setErr('시각은 09:30 처럼 24시간 형식으로 적어 주세요.');
    if (type === 'recurring' && days.length === 0) return setErr('반복할 요일을 하나 이상 골라 주세요.');
    const d = type === 'one_off' ? date || defaultDate : null;
    if (d && !DATE_RE.test(d)) return setErr('날짜는 2026-12-24 형식으로 적어 주세요.');
    setErr(null);
    onSave({ title: title.trim(), category, schedule_type: type, scheduled_time: time, scheduled_date: d, recurrence_days: type === 'recurring' ? [...days].sort() : null });
  };

  return (
    <>
      <TextInput testID="schedule-title" value={title} onChangeText={setTitle} placeholder="예) 저녁 이유식" placeholderTextColor={colors.textSoft} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => timeRef.current?.focus()} style={styles.input} />
      <Soft>카테고리</Soft>
      <View style={styles.wrap}>{CATEGORIES.map((c) => <Chip key={c} label={`${CATEGORY_EMOJI[c]} ${CATEGORY_LABEL[c]}`} selected={category === c} onPress={() => setCategory(c)} />)}</View>
      {!editing ? (
        <>
          <Soft>유형</Soft>
          <View style={styles.wrap}>
            <Chip label="반복" selected={type === 'recurring'} onPress={() => setType('recurring')} testID="type-recurring" />
            <Chip label="단발" selected={type === 'one_off'} onPress={() => setType('one_off')} testID="type-one_off" />
          </View>
        </>
      ) : null}
      <Soft>시각 (HH:mm)</Soft>
      <TextInput ref={timeRef} testID="schedule-time" value={time} onChangeText={setTime} style={styles.input} maxLength={5} keyboardType="numbers-and-punctuation" returnKeyType={type === 'one_off' ? 'next' : 'done'} blurOnSubmit={type !== 'one_off'} onSubmitEditing={() => (type === 'one_off' ? dateRef.current?.focus() : Keyboard.dismiss())} />
      {type === 'recurring' ? (
        <>
          <Soft>반복 요일</Soft>
          <View style={styles.wrap}>
            {DOW_LABEL.map((l, i) => <Chip key={l} testID={`dow-${i}`} label={l} selected={days.includes(i)} onPress={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
          </View>
        </>
      ) : (
        <>
          <Soft>날짜 (YYYY-MM-DD)</Soft>
          <TextInput ref={dateRef} testID="schedule-date" value={date} onChangeText={setDate} style={styles.input} maxLength={10} keyboardType="numbers-and-punctuation" returnKeyType="done" onSubmitEditing={save} />
        </>
      )}
      {err ? <Text style={{ color: colors.coralDark }}>{err}</Text> : null}
      <View style={styles.actions}>
        <View style={{ flex: 1 }}><Button label="닫기" tone="ghost" onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button label="저장" onPress={save} testID="schedule-save" /></View>
      </View>
      {editing && onDelete ? (
        confirmDel ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>정말 삭제할까요? 이미 남긴 체크인 기록은 그대로 남아요.</Text>
            <View style={styles.actions}>
              <View style={{ flex: 1 }}><Button label="취소" tone="ghost" onPress={() => setConfirmDel(false)} /></View>
              <View style={{ flex: 1 }}><Button label="삭제 확인" tone="danger" onPress={() => onDelete(item!.id)} testID="schedule-delete-confirm" /></View>
            </View>
          </View>
        ) : (
          <Button label="이 일정 삭제" tone="ghost" icon="trash-outline" onPress={() => setConfirmDel(true)} testID="schedule-delete" />
        )
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, minHeight: touch.comfy, backgroundColor: colors.card, color: colors.text, fontSize: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  confirm: { backgroundColor: colors.coralSoft, borderRadius: 14, padding: 12, gap: 8 },
  confirmText: { color: colors.coralDark, fontWeight: '700', fontSize: 13 },
});
