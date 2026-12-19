import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card } from './ui';
import { formatRecurrence } from '@/domain/recurrence';
import { DoneWhoLine } from './DoneWhoLine';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type CheckinLog, type ScheduleItem, type SpaceMember } from '@/domain/types';
import { dateKey } from '@/domain/kst';
import { formatWindow } from '@/domain/timeWindow';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const MAX_LINES = 3;

/** 날짜가 오늘이면 '오늘만', 아니면 'MM/DD만'. */
function oneOffLabel(date: string | null): string {
  if (!date || date === dateKey(new Date())) return t('calendar.onlyToday');
  return t('calendar.onlyDate', { date: date.slice(5).replace('-', '/') });
}

/**
 * 캘린더 일정 카드. 본문(시간·제목·칩) 전체가 수정 진입 버튼이고, 토글은 형제 요소라 서로 탭이 겹치지 않는다.
 * 연필 아이콘은 본문 안의 장식(별도 터치 대상 아님)이라 작아도 누르기 어렵지 않다.
 */
export function ScheduleRow({ item: it, onEdit, onToggle, doneLogs, members = [] }: {
  item: ScheduleItem; onEdit: () => void; onToggle: (v: boolean) => void;
  /** 선택일의 완료 기록(읽기 전용 표시). 없거나 비면 아무것도 그리지 않는다. */
  doneLogs?: CheckinLog[]; members?: SpaceMember[];
}) {
  const shown = (doneLogs ?? []).slice(0, MAX_LINES);
  const more = (doneLogs?.length ?? 0) - shown.length;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={!it.is_active && { opacity: 0.5 }}>
      <View style={styles.row}>
        <Pressable
          testID={`edit-${it.id}`}
          accessibilityRole="button"
          accessibilityLabel={t('calendar.editA11y', { title: it.title })}
          onPress={onEdit}
          style={({ pressed }) => [styles.body, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.time}>{formatWindow(it)}</Text>
            <Text style={styles.title}>{it.title}</Text>
            <View style={styles.badges}>
              <Badge tone="honey" label={`${CATEGORY_EMOJI[it.category]} ${CATEGORY_LABEL[it.category]}`} />
              {it.schedule_type === 'recurring'
                ? <Badge tone="sage" icon="repeat" label={formatRecurrence(it.recurrence_days)} />
                : <Badge tone="coral" icon="flag" label={oneOffLabel(it.scheduled_date)} />}
            </View>
            {shown.map((l) => <DoneWhoLine key={l.id} log={l} members={members} testID={`done-who-${l.id}`} numberOfLines={2} />)}
            {more > 0 ? <Text style={styles.more}>{t('calendar.moreItems', { count: more })}</Text> : null}
          </View>
          <Ionicons name="create-outline" size={18} color={colors.warmGray} />
        </Pressable>
        <Switch testID={`active-${it.id}`} accessibilityLabel={t('calendar.activeA11y', { title: it.title })} value={it.is_active} onValueChange={onToggle} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
    </Card>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min, borderRadius: 10, paddingVertical: 2 },
  pressed: { opacity: 0.55, backgroundColor: colors.sand },
  text: { flex: 1, gap: 4 },
  badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  more: { fontSize: 12, color: colors.textSoft },
  time: { fontSize: 15, fontWeight: '800', color: colors.primary },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
});
