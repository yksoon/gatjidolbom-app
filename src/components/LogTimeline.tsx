import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Chip, Soft } from './ui';
import { dateKey, timeLabel } from '@/domain/kst';
import { CATEGORY_EMOJI, CATEGORY_LABEL, REACTION_EMOJI, REACTION_LABEL, type CheckinLog, type Reaction, type SpaceMember } from '@/domain/types';
import { colors } from '@/theme';

const REACTIONS: Reaction[] = ['thanks', 'heart', 'night_hug'];

export function LogTimeline({ logs, members, currentUserId, onReact }: { logs: CheckinLog[]; members: SpaceMember[]; currentUserId: string; onReact: (id: string, r: Reaction) => void }) {
  if (logs.length === 0) return <Soft>아직 기록이 없어요. 첫 체크인을 남겨 볼까요?</Soft>;
  return (
    <View style={{ gap: 10 }}>
      {logs.map((l) => {
        const who = members.find((m) => m.user_id === l.actor_user_id)?.display_name ?? '가족';
        const mine = l.actor_user_id === currentUserId;
        const d = new Date(l.checked_at);
        return (
          <View key={l.id} style={styles.row} testID={`log-${l.id}`}>
            <View style={styles.head}>
              <Text style={styles.who}>{CATEGORY_EMOJI[l.category]} {who}</Text>
              <Text style={styles.time}>{dateKey(d).slice(5)} {timeLabel(d)}</Text>
              <Badge label={`${CATEGORY_LABEL[l.category]} · ×${l.applied_weight.toFixed(1)}`} tone={l.applied_weight > 1 ? 'coral' : 'sand'} />
            </View>
            {l.note ? <Soft>“{l.note}”</Soft> : null}
            {mine ? (
              l.reaction ? <Soft>{REACTION_EMOJI[l.reaction]} 상대가 {REACTION_LABEL[l.reaction]}라고 마음을 전했어요</Soft> : null
            ) : (
              <View style={styles.chips}>
                {REACTIONS.map((r) => (
                  <Chip key={r} testID={`reaction-${l.id}-${r}`} label={`${REACTION_EMOJI[r]} ${REACTION_LABEL[r]}`} selected={l.reaction === r} tone="coral" onPress={() => onReact(l.id, r)} />
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 10, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  who: { fontWeight: '700', color: colors.text, fontSize: 14 },
  time: { color: colors.textSoft, fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
