import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheet, Button, Chip, SheetBody, Soft } from './ui';
import { TimePickerSheet } from './TimePickerSheet';
import { DOW_LABEL, addDaysKey, dateKey, dowOfKey, parseDateKey, timeLabel } from '@/domain/kst';
import { DURATION_MAIN, DURATION_MORE, QUICK_KINDS, QUICK_LABEL, endOf, formatDuration, formatTimeKo, quickPick } from '@/domain/timePicker';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, type Category, type ScheduleItem, type ScheduleType } from '@/domain/types';
import type { NewSchedule } from '@/data/repository';
import { radius, space, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 새 일정 추가 / 기존 일정 수정·삭제 바텀시트. item 이 있으면 수정 모드. */
export function ScheduleSheet({ visible, item, defaultDate, onClose, onSave, onDelete }: {
  visible: boolean; item?: ScheduleItem | null; defaultDate: string; onClose: () => void;
  onSave: (n: NewSchedule) => void; onDelete?: (id: string) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID={item ? 'edit-schedule-modal' : 'add-schedule-modal'} bare title={item ? '일정 수정' : '새 일정 추가'}>
      {/* Modal 이 닫히면 폼이 언마운트되므로 열 때마다 초기값으로 시작한다 */}
      <ScheduleForm item={item} defaultDate={defaultDate} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    </BottomSheet>
  );
}

function ScheduleForm({ item, defaultDate, onClose, onSave, onDelete }: {
  item?: ScheduleItem | null; defaultDate: string; onClose: () => void; onSave: (n: NewSchedule) => void; onDelete?: (id: string) => void;
}) {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const editing = !!item;
  const [title, setTitle] = useState(item?.title ?? '');
  const [category, setCategory] = useState<Category>(item?.category ?? 'feeding');
  const [type, setType] = useState<ScheduleType>(item?.schedule_type ?? 'recurring');
  const [time, setTime] = useState(item?.scheduled_time ?? '09:00');
  const [days, setDays] = useState<number[]>(item?.recurrence_days ?? [1, 2, 3, 4, 5]);
  const [date, setDate] = useState(item?.scheduled_date ?? defaultDate);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  // 길이·종료는 화면 안내용(저장하지 않는다). 일정 데이터는 시작 시각만 가진다.
  const [duration, setDuration] = useState(60);
  const [moreDur, setMoreDur] = useState(false);

  const applyQuick = (k: (typeof QUICK_KINDS)[number]) => {
    const now = new Date();
    const r = quickPick(k, { date: dateKey(now), time: timeLabel(now) });
    setTime(r.time);
    if (type === 'one_off') setDate(r.date);
  };
  const dateLabel = (key: string) => { const { month, day } = parseDateKey(key); return `${month}월 ${day}일 (${DOW_LABEL[dowOfKey(key)]})`; };
  const dateOk = DATE_RE.test(date);
  const end = endOf({ date: dateOk ? date : defaultDate, time: TIME_RE.test(time) ? time : '09:00' }, duration);

  const save = () => {
    Keyboard.dismiss();
    if (!title.trim()) return setErr('일정 이름을 적어 주세요.');
    if (!TIME_RE.test(time)) return setErr('시작 시간을 골라 주세요.');
    if (type === 'recurring' && days.length === 0) return setErr('반복할 요일을 하나 이상 골라 주세요.');
    const d = type === 'one_off' ? date || defaultDate : null;
    if (d && !DATE_RE.test(d)) return setErr('날짜를 확인해 주세요.');
    setErr(null);
    onSave({ title: title.trim(), category, schedule_type: type, scheduled_time: time, scheduled_date: d, recurrence_days: type === 'recurring' ? [...days].sort() : null });
  };

  const footer = (
    <>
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

  return (
    <SheetBody footer={footer}>
      <TextInput testID="schedule-title" value={title} onChangeText={setTitle} placeholder="예) 저녁 이유식" placeholderTextColor={colors.textSoft} keyboardAppearance={keyboardAppearance} returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} style={styles.input} />
      <Soft>카테고리</Soft>
      <View style={styles.wrap}>{CATEGORIES.map((c) => <Chip key={c} label={`${CATEGORY_EMOJI[c]} ${CATEGORY_LABEL[c]}`} selected={category === c} onPress={() => setCategory(c)} />)}</View>
      {!editing ? (
        <>
          <Soft>유형</Soft>
          <View style={styles.wrap}>
            <Chip label="반복" selected={type === 'recurring'} onPress={() => setType('recurring')} testID="type-recurring" />
            <Chip label="오늘만" selected={type === 'one_off'} onPress={() => setType('one_off')} testID="type-one_off" />
          </View>
        </>
      ) : null}
      <Soft>빠른 선택</Soft>
      <View style={styles.wrap}>{QUICK_KINDS.map((k) => <Chip key={k} testID={`quick-${k}`} label={QUICK_LABEL[k]} onPress={() => applyQuick(k)} />)}</View>
      <View style={styles.panel}>
        {type === 'one_off' ? (
          <View style={styles.line}>
            <Text style={styles.lineLabel}>날짜</Text>
            <View style={styles.lineRight}>
              <Pressable testID="date-prev" accessibilityRole="button" accessibilityLabel="하루 전" onPress={() => setDate(addDaysKey(dateOk ? date : defaultDate, -1))} style={styles.step}><Text style={styles.stepText}>‹</Text></Pressable>
              <View style={styles.dateChip} accessible accessibilityLabel={`날짜 ${dateLabel(dateOk ? date : defaultDate)}`}><Text style={styles.dateText}>{dateLabel(dateOk ? date : defaultDate)}</Text></View>
              <Pressable testID="date-next" accessibilityRole="button" accessibilityLabel="하루 뒤" onPress={() => setDate(addDaysKey(dateOk ? date : defaultDate, 1))} style={styles.step}><Text style={styles.stepText}>›</Text></Pressable>
            </View>
          </View>
        ) : null}
        <View style={styles.line}>
          <Text style={styles.lineLabel}>시작</Text>
          <Pressable testID="schedule-time" accessibilityRole="button" accessibilityLabel={`시작 시간 ${formatTimeKo(time)}, 눌러서 바꾸기`} onPress={() => { Keyboard.dismiss(); setPickerOpen(true); }} style={styles.timeChip}>
            <Text style={styles.timeText}>{TIME_RE.test(time) ? formatTimeKo(time) : time}</Text>
          </Pressable>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineLabel}>길이</Text>
          <View style={[styles.lineRight, { flexWrap: 'wrap' }]}>
            {DURATION_MAIN.map((d) => <Chip key={d} testID={`dur-${d}`} label={formatDuration(d)} selected={duration === d} onPress={() => setDuration(d)} />)}
            <Chip testID="dur-more" label="…" selected={moreDur || !(DURATION_MAIN as readonly number[]).includes(duration)} onPress={() => setMoreDur((v) => !v)} />
          </View>
        </View>
        {moreDur ? (
          <View style={styles.wrap}>{DURATION_MORE.map((d) => <Chip key={d} testID={`dur-${d}`} label={formatDuration(d)} selected={duration === d} onPress={() => setDuration(d)} />)}</View>
        ) : null}
        <View style={styles.line}>
          <Text style={styles.lineLabel}>종료</Text>
          <Text style={styles.endText} testID="schedule-end">{`${end.nextDay ? '다음날 ' : ''}${formatTimeKo(end.time)} · 자동 계산`}</Text>
        </View>
      </View>
      <TimePickerSheet visible={pickerOpen} value={TIME_RE.test(time) ? time : '09:00'} onClose={() => setPickerOpen(false)} onChange={setTime} />
      {type === 'recurring' ? (
        <>
          <Soft>반복 요일</Soft>
          <View style={styles.wrap}>
            {DOW_LABEL.map((l, i) => <Chip key={l} testID={`dow-${i}`} label={l} selected={days.includes(i)} onPress={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
          </View>
        </>
      ) : null}
      {err ? <Text style={{ color: colors.coralDark }}>{err}</Text> : null}
    </SheetBody>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, minHeight: touch.comfy, backgroundColor: colors.card, color: colors.text, fontSize: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: touch.min, gap: space.sm },
  lineLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  lineRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1, justifyContent: 'flex-end' },
  step: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, color: colors.primary, fontWeight: '700' },
  dateChip: { minHeight: touch.min, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  dateText: { fontSize: 14, fontWeight: '700', color: colors.text },
  timeChip: { minHeight: touch.comfy, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.sageSoft, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  timeText: { fontSize: 16, fontWeight: '800', color: colors.primary },
  endText: { fontSize: 14, color: colors.textSoft },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  confirm: { backgroundColor: colors.coralSoft, borderRadius: 14, padding: 12, gap: 8 },
  confirmText: { color: colors.coralDark, fontWeight: '700', fontSize: 13 },
});
