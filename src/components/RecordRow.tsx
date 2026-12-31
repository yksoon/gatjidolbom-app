import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CardMetaRow } from './CardMetaRow';
import { memberIndex, memberTone } from './memberTone';
import { participantsOf } from '@/domain/checkin';
import { timeLabel } from '@/domain/kst';
import { CATEGORY_EMOJI, CATEGORY_LABEL, REACTIONS, REACTION_EMOJI, REACTION_LABEL, type CheckinLog, type Reaction, type SpaceMember } from '@/domain/types';
import { formatClock } from '@/i18n/format';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 이름표 대상: 참여자(행위자·함께)를 구성원 고정 순서로. 탈퇴한 id 는 제외, 아무도 없으면 빈 배열. */
export function recordWho(log: Pick<CheckinLog, 'actor_user_id' | 'with_user_ids'>, members: SpaceMember[]): SpaceMember[] {
  const ids = participantsOf(log);
  return members.filter((m) => ids.includes(m.user_id));
}

/** 완료 때 적은 메모. 빠른 기록·삭제된 일정은 note 가 이미 제목이라 중복 표시하지 않는다(useDayRecords.recordTitle). */
export function recordMemo(log: Pick<CheckinLog, 'schedule_item_id' | 'note'>, title: string): string | null {
  const note = log.note?.trim();
  return log.schedule_item_id && note && note !== title ? note : null;
}

/**
 * 돌봄 기록 한 줄: 시간 · 카테고리 칩 · 제목 · 이름표(엄마/아빠/함께) · 리액션.
 * 사람별 수치·순위 없이 '누가 했는지'만 보여 준다. 본인이 참여한 기록엔 리액션을 남길 수 없다(DoneCard 와 동일).
 */
export function RecordRow({ log, title, members, currentUserId, onReact }: {
  log: CheckinLog; title: string; members: SpaceMember[]; currentUserId: string; onReact: (id: string, r: Reaction) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const who = recordWho(log, members);
  const names = who.length ? who.map((m) => m.display_name) : [t('common.family')];
  const time = formatClock(timeLabel(new Date(log.checked_at)));
  const participant = participantsOf(log).includes(currentUserId);
  const memo = recordMemo(log, title);
  const a11yBase = t(names.length > 1 ? 'records.rowA11yTogether' : 'records.rowA11y', { time, title, who: names.join('·') });
  const a11y = memo ? `${a11yBase}. ${memo}` : a11yBase;
  return (
    <View style={styles.card} testID={`record-${log.id}`} accessible accessibilityLabel={a11y}>
      <CardMetaRow time={time} category={`${CATEGORY_EMOJI[log.category]} ${CATEGORY_LABEL[log.category]}`} />
      <Text style={styles.title}>{title}</Text>
      {memo ? <Text testID={`record-note-${log.id}`} style={styles.memo}>{memo}</Text> : null}
      <View style={styles.names} importantForAccessibility="no-hide-descendants">
        {who.length ? who.map((m) => {
          const tone = memberTone(colors, memberIndex(members, m.user_id));
          return (
            <View key={m.user_id} style={[styles.tag, { backgroundColor: tone.solid }]}>
              <Text style={[styles.tagText, { color: colors.onPastel }]} numberOfLines={1}>{m.display_name}</Text>
            </View>
          );
        }) : <Text style={styles.tagPlain}>{names[0]}</Text>}
      </View>
      {participant ? (
        log.reaction ? <Text style={styles.sub}>{t('today.reactionReceived', { emoji: REACTION_EMOJI[log.reaction], label: REACTION_LABEL[log.reaction] })}</Text> : null
      ) : (
        <View style={styles.chips}>
          {REACTIONS.map((r) => (
            <Pressable
              key={r}
              testID={`record-reaction-${log.id}-${r}`}
              accessibilityRole="button"
              accessibilityState={{ selected: log.reaction === r }}
              accessibilityLabel={`${REACTION_EMOJI[r]} ${REACTION_LABEL[r]}`}
              onPress={() => onReact(log.id, r)}
              style={[styles.chip, log.reaction === r && styles.chipOn]}
            >
              <Text style={[styles.chipText, log.reaction === r && { color: colors.coralDark }]}>{REACTION_EMOJI[r]} {REACTION_LABEL[r]}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  memo: { fontSize: 13, color: colors.textSoft },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, minHeight: 24, borderRadius: radius.pill, justifyContent: 'center', maxWidth: 160 },
  tagText: { fontSize: 12, fontWeight: '700' },
  tagPlain: { fontSize: 12, fontWeight: '700', color: colors.textSoft },
  sub: { fontSize: 12, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: touch.min, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.coralSoft, borderColor: colors.coral },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.text },
});
