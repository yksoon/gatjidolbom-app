import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from './ui';
import { memberIndex, memberTone } from './Bars';
import { ConfirmDialog } from './ConfirmDialog';
import { DoneWhoLine } from './DoneWhoLine';
import { WithMemberSheet } from './WithMemberSheet';
import { doneWho } from '@/domain/checkin';
import { timeLabel } from '@/domain/kst';
import { REACTIONS, REACTION_EMOJI, REACTION_LABEL, type CheckinLog, type Reaction, type SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 완료한 돌봄 카드: '엄마 · 07:39 완료' + 공감 리액션 미니 칩 + 되돌리기. */
export function DoneCard({ log, title, members, currentUserId, onReact, onUndo, onLeave, onChangeWith }: {
  log: CheckinLog; title: string; members: SpaceMember[]; currentUserId: string;
  onReact: (id: string, r: Reaction) => void; onUndo: (id: string) => void;
  onLeave?: (id: string) => void; onChangeWith?: (id: string, ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // 탈퇴·추방 등 구성원에 없는 id 는 표시에서 제외
  const { withMembers, together, who } = doneWho(log, members);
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
      accessibilityLabel={t(together ? 'today.doneByTogetherA11y' : 'today.doneByA11y', { who, time, title })}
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
          <DoneWhoLine log={log} members={members} suffix={log.note && log.schedule_item_id ? ` · “${log.note}”` : ''} />
        </View>
        {log.applied_weight > 1 ? <Badge tone="coral" label={`×${log.applied_weight.toFixed(1)}`} /> : null}
        {mine ? (
          <Pressable testID={`undo-${log.id}`} accessibilityRole="button" accessibilityLabel={t('today.undoA11y')} onPress={() => setConfirming(true)} style={styles.undoBtn}>
            <Text style={styles.undoText}>{t('today.undo')}</Text>
          </Pressable>
        ) : null}
      </View>
      {together && (mine || isWith) ? (
        <View style={styles.togetherRow}>
          {mine && onChangeWith && members.length > 1 ? (
            <Pressable testID={`edit-with-${log.id}`} accessibilityRole="link" onPress={() => setEditing(true)} style={styles.linkBtn}>
              <Text style={styles.linkText}>{t('today.editWith')}</Text>
            </Pressable>
          ) : null}
          {isWith && onLeave ? (
            <Pressable testID={`leave-${log.id}`} accessibilityRole="button" onPress={() => setLeaving(true)} style={styles.linkBtn}>
              <Text style={styles.linkText}>{t('today.leaveWith')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : mine && !together && onChangeWith && members.length > 1 ? (
        <View style={styles.togetherRow}>
          <Pressable testID={`edit-with-${log.id}`} accessibilityRole="link" onPress={() => setEditing(true)} style={styles.linkBtn}>
            <Text style={styles.linkText}>{t('today.addWith')}</Text>
          </Pressable>
        </View>
      ) : null}
      {participant ? (
        log.reaction ? <Text style={styles.sub}>{t('today.reactionReceived', { emoji: REACTION_EMOJI[log.reaction], label: REACTION_LABEL[log.reaction] })}</Text> : null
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
        title={t('today.undoConfirmTitle', { title })}
        message={t('today.undoConfirmMsg')}
        confirmLabel={t('today.undoConfirmOk')}
        tone="destructive"
        onConfirm={confirmUndo}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        visible={leaving}
        title={t('today.leaveTitle')}
        message={t('today.leaveMsg')}
        confirmLabel={t('today.leaveOk')}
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
