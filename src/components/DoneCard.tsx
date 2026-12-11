import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from './ui';
import { memberIndex, memberTone } from './Bars';
import { ConfirmDialog } from './ConfirmDialog';
import { WithMemberSheet } from './WithMemberSheet';
import { timeLabel } from '@/domain/kst';
import { REACTIONS, REACTION_EMOJI, REACTION_LABEL, type CheckinLog, type Reaction, type SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

/** 완료한 돌봄 카드: '엄마 · 07:39 완료' + 공감 리액션 미니 칩 + 되돌리기. */
export function DoneCard({ log, title, members, currentUserId, onReact, onUndo, onLeave, onChangeWith }: {
  log: CheckinLog; title: string; members: SpaceMember[]; currentUserId: string;
  onReact: (id: string, r: Reaction) => void; onUndo: (id: string) => void;
  onLeave?: (id: string) => void; onChangeWith?: (id: string, ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // 탈퇴·추방 등 구성원에 없는 id 는 표시에서 제외
  const withMembers = (log.with_user_ids ?? []).map((id) => members.find((m) => m.user_id === id)).filter((m): m is SpaceMember => !!m);
  const together = withMembers.length > 0;
  const actorName = members.find((m) => m.user_id === log.actor_user_id)?.display_name ?? '가족';
  const who = together ? [actorName, ...withMembers.map((m) => m.display_name)].join('·') + ' 함께' : actorName;
  const tone = memberTone(colors, memberIndex(members, log.actor_user_id));
  const tone2 = together ? memberTone(colors, memberIndex(members, withMembers[0].user_id)) : tone;
  const time = timeLabel(new Date(log.checked_at));
  const mine = log.actor_user_id === currentUserId;
  const isWith = (log.with_user_ids ?? []).includes(currentUserId);
  const participant = mine || isWith;
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirmUndo = () => {
    if (busy) return;
    setBusy(true);
    setConfirming(false);
    try { onUndo(log.id); } finally { setBusy(false); }
  };
  return (
    <View
      style={[styles.card, together ? { backgroundColor: colors.sageSoft, borderColor: colors.sageLine } : { backgroundColor: tone.soft, borderColor: tone.line }]}
      testID={`log-${log.id}`}
      accessible={false}
      accessibilityLabel={together ? `${who}가 ${time}에 완료한 ${title}` : `${who}님이 ${time}에 완료한 ${title}`}
    >
      {together ? (
        <View style={styles.barSplit}>
          <View style={{ flex: 1, backgroundColor: tone.solid }} />
          <View style={{ flex: 1, backgroundColor: tone2.solid }} />
        </View>
      ) : <View style={[styles.bar, { backgroundColor: tone.solid }]} />}
      <View style={styles.row}>
        <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.whoRow}>
            <View style={[styles.dot, { backgroundColor: tone.solid }]} />
            {together ? <View style={[styles.dot, { backgroundColor: tone2.solid, marginLeft: -2 }]} /> : null}
            <Text style={[styles.sub, { flexShrink: 1 }]}>{who} · {time} 완료{log.note && log.schedule_item_id ? ` · “${log.note}”` : ''}</Text>
          </View>
        </View>
        {log.applied_weight > 1 ? <Badge tone="coral" label={`×${log.applied_weight.toFixed(1)}`} /> : null}
        {mine ? (
          <Pressable testID={`undo-${log.id}`} accessibilityRole="button" accessibilityLabel="미완료로 되돌리기" onPress={() => setConfirming(true)} style={styles.undoBtn}>
            <Text style={styles.undoText}>미완료</Text>
          </Pressable>
        ) : null}
      </View>
      {together && (mine || isWith) ? (
        <View style={styles.togetherRow}>
          {mine && onChangeWith && members.length > 1 ? (
            <Pressable testID={`edit-with-${log.id}`} accessibilityRole="link" onPress={() => setEditing(true)} style={styles.linkBtn}>
              <Text style={styles.linkText}>함께한 사람 수정</Text>
            </Pressable>
          ) : null}
          {isWith && onLeave ? (
            <Pressable testID={`leave-${log.id}`} accessibilityRole="button" onPress={() => setLeaving(true)} style={styles.linkBtn}>
              <Text style={styles.linkText}>나는 빠질게요</Text>
            </Pressable>
          ) : null}
        </View>
      ) : mine && !together && onChangeWith && members.length > 1 ? (
        <View style={styles.togetherRow}>
          <Pressable testID={`edit-with-${log.id}`} accessibilityRole="link" onPress={() => setEditing(true)} style={styles.linkBtn}>
            <Text style={styles.linkText}>함께한 사람 추가</Text>
          </Pressable>
        </View>
      ) : null}
      {participant ? (
        log.reaction ? <Text style={styles.sub}>{REACTION_EMOJI[log.reaction]} 상대가 “{REACTION_LABEL[log.reaction]}”라고 마음을 전했어요</Text> : null
      ) : (
        <View style={styles.chips}>
          {REACTIONS.map((r) => (
            <Pressable
              key={r}
              testID={`reaction-${log.id}-${r}`}
              accessibilityRole="button"
              accessibilityState={{ selected: log.reaction === r }}
              onPress={() => onReact(log.id, r)}
              hitSlop={{ top: 6, bottom: 6 }}
              style={[styles.chip, log.reaction === r && styles.chipOn]}
            >
              <Text style={[styles.chipText, log.reaction === r && { color: colors.coralDark }]}>{REACTION_EMOJI[r]} {REACTION_LABEL[r]}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <ConfirmDialog
        visible={confirming}
        title={`'${title}'을(를) 미완료로 되돌릴까요?`}
        message="완료 기록과 받은 마음이 함께 지워져요."
        confirmLabel="미완료로 되돌리기"
        tone="destructive"
        onConfirm={confirmUndo}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        visible={leaving}
        title="이 기록에서 빠질까요?"
        message="기록에서 내 이름만 빠져요. 돌봄 기록은 그대로 남아요."
        confirmLabel="빠질게요"
        onConfirm={() => { setLeaving(false); onLeave?.(log.id); }}
        onCancel={() => setLeaving(false)}
      />
      {onChangeWith ? (
        <WithMemberSheet visible={editing} members={members} currentUserId={log.actor_user_id} selected={log.with_user_ids ?? []} onChange={(ids) => onChangeWith(log.id, ids)} onClose={() => setEditing(false)} />
      ) : null}
    </View>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.sageSoft, borderWidth: 1, borderColor: colors.sageLine, borderRadius: radius.md, padding: 12, paddingLeft: 16, gap: 8, overflow: 'hidden' },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  barSplit: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  togetherRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingLeft: 34 },
  linkBtn: { minHeight: touch.min, justifyContent: 'center' },
  linkText: { fontSize: 13, fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  undoBtn: { minHeight: touch.min, minWidth: touch.min, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 13, fontWeight: '700', color: colors.text },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 34 },
  chip: { minHeight: 36, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.coralSoft, borderColor: colors.coral },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.text },
});
