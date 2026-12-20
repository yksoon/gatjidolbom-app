import React, { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheet, Button, Chip, SheetBody, Soft } from './ui';
import { TimePickerSheet } from './TimePickerSheet';
import { MonthGrid } from './MonthGrid';
import { addDaysKey, dateKey, timeLabel } from '@/domain/kst';
import { formatDayWithDow, weekdayShortNames } from '@/i18n/format';
import { DURATION_OPTIONS, QUICK_KINDS, QUICK_LABEL, endOf, formatDuration, formatTimeKo, quickPick } from '@/domain/timePicker';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, type Category, type ScheduleItem, type ScheduleType } from '@/domain/types';
import type { NewSchedule } from '@/data/repository';
import { radius, space, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 새 일정 추가 / 기존 일정 수정·삭제 바텀시트. item 이 있으면 수정 모드. */
export function ScheduleSheet({ visible, item, defaultDate, onClose, onSave, onDelete }: {
  visible: boolean; item?: ScheduleItem | null; defaultDate: string; onClose: () => void;
  onSave: (n: NewSchedule) => void; onDelete?: (id: string) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID={item ? 'edit-schedule-modal' : 'add-schedule-modal'} bare title={item ? t('calendar.editSchedule') : t('calendar.addSchedule')}>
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
  const titleRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [err, setErr] = useState<string | null>(null);
  const [titleErr, setTitleErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  // 한 번만 일정의 날짜 달력(오늘 포함 미래만 선택 가능)
  const todayKey = dateKey(new Date());
  const [calOpen, setCalOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState((DATE_RE.test(date) ? date : defaultDate).slice(0, 7));
  const shownDate = DATE_RE.test(date) ? date : defaultDate;
  const canPrevDay = shownDate > todayKey;
  const canPrevMonth = viewMonth > todayKey.slice(0, 7);
  const moveMonth = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    const tot = y * 12 + (m - 1) + delta;
    setViewMonth(`${Math.floor(tot / 12)}-${String((tot % 12) + 1).padStart(2, '0')}`);
  };
  // 시간대 창(분). null = 정시(창 없음). 알림은 시작 시각에만 간다.
  const [windowMin, setWindowMin] = useState<number | null>(item?.window_minutes ?? null);
  const durationOptions = windowMin !== null && !(DURATION_OPTIONS as readonly number[]).includes(windowMin) ? [...DURATION_OPTIONS, windowMin].sort((x, y) => x - y) : DURATION_OPTIONS;

  const applyQuick = (k: (typeof QUICK_KINDS)[number]) => {
    const now = new Date();
    const r = quickPick(k, { date: dateKey(now), time: timeLabel(now) });
    setTime(r.time);
    if (type === 'one_off') setDate(r.date);
  };
  const dateLabel = (key: string) => formatDayWithDow(key);
  const dateOk = DATE_RE.test(date);
  const end = windowMin ? endOf({ date: dateOk ? date : defaultDate, time: TIME_RE.test(time) ? time : '09:00' }, windowMin) : null;

  const save = () => {
    Keyboard.dismiss();
    if (!title.trim()) {
      setErr(null);
      setTitleErr(t('calendar.errTitle'));
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      titleRef.current?.focus();
      return;
    }
    if (!TIME_RE.test(time)) return setErr(t('calendar.errTime'));
    if (type === 'recurring' && days.length === 0) return setErr(t('calendar.errDays'));
    const d = type === 'one_off' ? date || defaultDate : null;
    if (d && !DATE_RE.test(d)) return setErr(t('calendar.errDate'));
    setErr(null);
    onSave({ title: title.trim(), category, schedule_type: type, scheduled_time: time, scheduled_date: d, recurrence_days: type === 'recurring' ? [...days].sort() : null, window_minutes: windowMin });
  };

  const footer = (
    <>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}><Button label={t('common.close')} tone="ghost" onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button label={t('common.save')} onPress={save} testID="schedule-save" /></View>
      </View>
      {editing && onDelete ? (
        confirmDel ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>{t('calendar.deleteConfirm')}</Text>
            <View style={styles.actions}>
              <View style={{ flex: 1 }}><Button label={t('common.cancel')} tone="ghost" onPress={() => setConfirmDel(false)} /></View>
              <View style={{ flex: 1 }}><Button label={t('calendar.deleteOk')} tone="danger" onPress={() => onDelete(item!.id)} testID="schedule-delete-confirm" /></View>
            </View>
          </View>
        ) : (
          <Button label={t('calendar.deleteSchedule')} tone="ghost" icon="trash-outline" onPress={() => setConfirmDel(true)} testID="schedule-delete" />
        )
      ) : null}
    </>
  );

  return (
    <SheetBody footer={footer} scrollRef={scrollRef}>
      <TextInput ref={titleRef} testID="schedule-title" value={title} onChangeText={(v) => { setTitle(v); setTitleErr(null); }} accessibilityHint={titleErr ?? undefined} aria-invalid={titleErr ? true : undefined} placeholder={t('calendar.titlePlaceholder')} placeholderTextColor={colors.textSoft} keyboardAppearance={keyboardAppearance} returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} style={[styles.input, titleErr ? styles.inputError : null]} />
      {titleErr ? <Text testID="schedule-title-error" accessibilityRole="alert" style={styles.titleError}>{titleErr}</Text> : null}
      <Soft>{t('calendar.category')}</Soft>
      <View style={styles.wrap}>{CATEGORIES.map((c) => <Chip key={c} label={`${CATEGORY_EMOJI[c]} ${CATEGORY_LABEL[c]}`} selected={category === c} onPress={() => setCategory(c)} />)}</View>
      {!editing ? (
        <>
          <Soft>{t('calendar.type')}</Soft>
          <View style={styles.wrap}>
            <Chip label={t('calendar.repeat')} selected={type === 'recurring'} onPress={() => setType('recurring')} testID="type-recurring" />
            <Chip label={t('calendar.oneTime')} selected={type === 'one_off'} onPress={() => setType('one_off')} testID="type-one_off" />
          </View>
        </>
      ) : null}
      <Soft>{t('calendar.quickPick')}</Soft>
      <View style={styles.wrap}>{QUICK_KINDS.map((k) => <Chip key={k} testID={`quick-${k}`} label={QUICK_LABEL[k]} onPress={() => applyQuick(k)} />)}</View>
      <View style={styles.panel}>
        {type === 'one_off' ? (
          <>
            <View style={styles.line}>
              <Text style={styles.lineLabel}>{t('calendar.date')}</Text>
              <View style={styles.lineRight}>
                <Pressable testID="date-prev" accessibilityRole="button" accessibilityLabel={canPrevDay ? t('calendar.dayBefore') : t('calendar.dayBeforeDisabled')} accessibilityState={{ disabled: !canPrevDay }} disabled={!canPrevDay} onPress={() => setDate(addDaysKey(shownDate, -1))} style={[styles.step, !canPrevDay && { opacity: 0.4 }]}><Text style={styles.stepText}>‹</Text></Pressable>
                <Pressable testID="date-chip" accessibilityRole="button" accessibilityLabel={t('calendar.dateA11y', { date: dateLabel(shownDate) })} accessibilityHint={t('calendar.dateChipHint')} accessibilityState={{ expanded: calOpen }} onPress={() => { Keyboard.dismiss(); if (!calOpen) setViewMonth(shownDate.slice(0, 7)); setCalOpen((v) => !v); }} style={styles.dateChip}><Text style={styles.dateText}>{dateLabel(shownDate)}</Text></Pressable>
                <Pressable testID="date-next" accessibilityRole="button" accessibilityLabel={t('calendar.dayAfter')} onPress={() => setDate(addDaysKey(shownDate, 1))} style={styles.step}><Text style={styles.stepText}>›</Text></Pressable>
              </View>
            </View>
            {calOpen ? (
              <View testID="date-calendar">
                <MonthGrid selected={shownDate} month={viewMonth} todayKey={todayKey} marked={new Set<string>()} disabledReasons
                  isDisabled={(k) => k < todayKey && k !== shownDate}
                  onSelect={(k) => { if (k < todayKey) return; setDate(k); setCalOpen(false); }}
                  onMonth={moveMonth} canPrev={canPrevMonth} />
              </View>
            ) : null}
          </>
        ) : null}
        <View style={styles.line}>
          <Text style={styles.lineLabel}>{t('calendar.start')}</Text>
          <Pressable testID="schedule-time" accessibilityRole="button" accessibilityLabel={t('calendar.startA11y', { time: formatTimeKo(time) })} onPress={() => { Keyboard.dismiss(); setPickerOpen(true); }} style={styles.timeChip}>
            <Text style={styles.timeText}>{TIME_RE.test(time) ? formatTimeKo(time) : time}</Text>
          </Pressable>
        </View>
        <View style={styles.rangeBlock}>
          <Text style={styles.lineLabel}>{t('calendar.length')}</Text>
          <View style={styles.wrap}>
            <Chip testID="dur-exact" label={t('calendar.exact')} selected={windowMin === null} onPress={() => setWindowMin(null)} />
            {durationOptions.map((d) => <Chip key={d} testID={`dur-${d}`} label={formatDuration(d)} selected={windowMin === d} onPress={() => setWindowMin(d)} />)}
          </View>
        </View>
        <Text style={styles.endText} testID="schedule-window-hint">
          {end
            ? t(end.nextDay ? 'calendar.windowHintNextDay' : 'calendar.windowHint', { start: formatTimeKo(TIME_RE.test(time) ? time : '09:00'), end: formatTimeKo(end.time) })
            : t('calendar.windowNone')}
        </Text>
      </View>
      <TimePickerSheet visible={pickerOpen} value={TIME_RE.test(time) ? time : '09:00'} onClose={() => setPickerOpen(false)} onChange={setTime} />
      {type === 'recurring' ? (
        <>
          <Soft>{t('calendar.repeatDays')}</Soft>
          <View style={styles.wrap}>
            {weekdayShortNames().map((l, i) => <Chip key={l} testID={`dow-${i}`} label={l} selected={days.includes(i)} onPress={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
          </View>
        </>
      ) : null}
      {err ? <Text style={{ color: colors.coralDark }}>{err}</Text> : null}
    </SheetBody>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  inputError: { borderColor: colors.coralDark, borderWidth: 2 },
  titleError: { color: colors.coralDark, fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, minHeight: touch.comfy, backgroundColor: colors.card, color: colors.text, fontSize: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  panel: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: touch.min, gap: space.sm },
  rangeBlock: { gap: space.xs },
  lineLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  lineRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1, justifyContent: 'flex-end' },
  step: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, color: colors.primary, fontWeight: '700' },
  dateChip: { minHeight: touch.min, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  dateText: { fontSize: 14, fontWeight: '700', color: colors.text },
  timeChip: { minHeight: touch.comfy, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.sageSoft, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  timeText: { fontSize: 16, fontWeight: '800', color: colors.primary },
  endText: { fontSize: 14, lineHeight: 20, color: colors.textSoft, paddingTop: 2 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  confirm: { backgroundColor: colors.coralSoft, borderRadius: 14, padding: 12, gap: 8 },
  confirmText: { color: colors.coralDark, fontWeight: '700', fontSize: 13 },
});
