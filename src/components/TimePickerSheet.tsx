import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet, Button } from './ui';
import { from12h, formatTimeKo, nearestMinuteChip, to12h, type Period } from '@/domain/timePicker';
import { radius, space, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const HOURS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]];
const MINUTES = [0, 10, 20, 30, 40, 50];

/** 시간 선택 바텀시트(버튼 그리드). 값은 'HH:mm'(24시간). 10분 단위가 아닌 기존 값도 그대로 보존·표시한다. */
export function TimePickerSheet({ visible, value, title = t('flow.startTime'), onClose, onChange }: {
  visible: boolean; value: string; title?: string; onClose: () => void; onChange: (hhmm: string) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="time-picker-sheet">
      <PickerBody value={value} title={title} onClose={onClose} onChange={onChange} />
    </BottomSheet>
  );
}

function PickerBody({ value, title, onClose, onChange }: { value: string; title: string; onClose: () => void; onChange: (hhmm: string) => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const init = to12h(value);
  const [period, setPeriod] = useState<Period>(init.period);
  const [hour12, setHour12] = useState(init.hour12);
  const [minute, setMinute] = useState(init.minute);
  const next = (p: Period, h: number, m: number) => { setPeriod(p); setHour12(h); setMinute(m); onChange(from12h(p, h, m)); };
  const current = from12h(period, hour12, minute);
  const activeChip = nearestMinuteChip(minute);

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.value} testID="time-picker-value" accessibilityLiveRegion="polite" accessibilityLabel={t('flow.pickedTimeA11y', { time: formatTimeKo(current) })}>{formatTimeKo(current)}</Text>
      </View>
      <View style={styles.segment} accessibilityRole="tablist">
        {([['AM', t('timePicker.am')], ['PM', t('timePicker.pm')]] as const).map(([p, label]) => (
          <Pressable key={p} testID={`period-${p}`} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: period === p }} onPress={() => next(p, hour12, minute)} style={[styles.segItem, period === p && styles.segOn]}>
            <Text style={[styles.segText, period === p && { color: colors.primary }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t('flow.hourLabel')}</Text>
      <View style={{ gap: space.sm }}>
        {HOURS.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((h) => (
              <Cell key={h} testID={`hour-${h}`} label={String(h)} a11y={t('flow.hourA11y', { h })} on={hour12 === h} height={touch.comfy} onPress={() => next(period, h, minute)} />
            ))}
          </View>
        ))}
      </View>
      <Text style={styles.label}>{t('flow.minuteLabel')}</Text>
      <View style={styles.row}>
        {MINUTES.map((m) => (
          <Cell key={m} testID={`minute-${m}`} label={String(m).padStart(2, '0')} a11y={t('flow.minuteA11y', { m })} on={activeChip === m} height={touch.comfy} onPress={() => next(period, hour12, m)} />
        ))}
      </View>
      <Button label={t('common.done')} onPress={onClose} testID="time-picker-done" />
    </View>
  );
}

function Cell({ label, a11y, on, onPress, testID, height }: { label: string; a11y: string; on: boolean; onPress: () => void; testID: string; height: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: on }} onPress={onPress} style={[styles.cell, { minHeight: height }, on && styles.cellOn]}>
      <Text style={[styles.cellText, on && { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  value: { fontSize: 28, fontWeight: '800', color: colors.primary },
  segment: { flexDirection: 'row', backgroundColor: colors.sand, borderRadius: radius.pill, padding: 3 },
  segItem: { flex: 1, minHeight: touch.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary },
  segText: { fontSize: 15, fontWeight: '700', color: colors.textSoft },
  label: { fontSize: 13, color: colors.textSoft, fontWeight: '700' },
  row: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, minWidth: touch.min, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  cellText: { fontSize: 17, fontWeight: '700', color: colors.text },
});
