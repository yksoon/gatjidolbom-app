import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from './ui';
import { memberIndex, memberTone } from './Bars';
import { ConfirmDialog } from './ConfirmDialog';
import { timeLabel } from '@/domain/kst';
import { REACTIONS, REACTION_EMOJI, REACTION_LABEL, type CheckinLog, type Reaction, type SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

/** 완료한 돌봄 카드: '엄마 · 07:39 완료' + 공감 리액션 미니 칩 + 되돌리기. */
export function DoneCard({ log, title, members, currentUserId, onReact, onUndo }: {
  log: CheckinLog; title: string; members: SpaceMember[]; currentUserId: string;
  onReact: (id: string, r: Reaction) => void; onUndo: (id: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const who = members.find((m) => m.user_id === log.actor_user_id)?.display_name ?? '가족';
  const tone = memberTone(colors, memberIndex(members, log.actor_user_id));
  const time = timeLabel(new Date(log.checked_at));
  const mine =log.actor_user_id === currentUserId;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirmUndo = () => {
    if (busy) return;
    setBusy(true);
    setConfirming(false);
    try { onUndo(log.id); } finally { setBusy(false); }
  };
  return (
    <View
      style={[styles.card, { backgroundColor: tone.soft, borderColor: tone.line }]}
      testID={`log-${log.id}`}
      accessible={false}
      accessibilityLabel={`${who}님이 ${time}에 완료한 ${title}`}
    >
      <View style={[styles.bar, { backgroundColor: tone.solid }]} />
      <View style={styles.row}>
        <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.whoRow}>
            <View style={[styles.dot, { backgroundColor: tone.solid }]} />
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
      {mine ? (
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
    </View>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.sageSoft, borderWidth: 1, borderColor: colors.sageLine, borderRadius: radius.md, padding: 12, paddingLeft: 16, gap: 8, overflow: 'hidden' },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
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
