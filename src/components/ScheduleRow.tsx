import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card } from './ui';
import { formatRecurrence } from '@/domain/recurrence';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem } from '@/domain/types';
import { dateKey } from '@/domain/kst';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';

/** 날짜가 오늘이면 '오늘만', 아니면 'MM/DD만'. */
function oneOffLabel(date: string | null): string {
  if (!date || date === dateKey(new Date())) return '오늘만';
  return `${date.slice(5).replace('-', '/')}만`;
}

/**
 * 캘린더 일정 카드. 본문(시간·제목·칩) 전체가 수정 진입 버튼이고, 토글은 형제 요소라 서로 탭이 겹치지 않는다.
 * 연필 아이콘은 본문 안의 장식(별도 터치 대상 아님)이라 작아도 누르기 어렵지 않다.
 */
export function ScheduleRow({ item: it, onEdit, onToggle }: { item: ScheduleItem; onEdit: () => void; onToggle: (v: boolean) => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={!it.is_active && { opacity: 0.5 }}>
      <View style={styles.row}>
        <Pressable
          testID={`edit-${it.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${it.title} 일정 수정`}
          onPress={onEdit}
          style={({ pressed }) => [styles.body, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.time}>{it.scheduled_time}</Text>
            <Text style={styles.title}>{it.title}</Text>
            <View style={styles.badges}>
              <Badge tone="honey" label={`${CATEGORY_EMOJI[it.category]} ${CATEGORY_LABEL[it.category]}`} />
              {it.schedule_type === 'recurring'
                ? <Badge tone="sage" icon="repeat" label={formatRecurrence(it.recurrence_days)} />
                : <Badge tone="coral" icon="flag" label={oneOffLabel(it.scheduled_date)} />}
            </View>
          </View>
          <Ionicons name="create-outline" size={18} color={colors.warmGray} />
        </Pressable>
        <Switch testID={`active-${it.id}`} accessibilityLabel={`${it.title} 사용`} value={it.is_active} onValueChange={onToggle} trackColor={{ true: colors.primary, false: colors.border }} />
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
  time: { fontSize: 15, fontWeight: '800', color: colors.primary },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
});
