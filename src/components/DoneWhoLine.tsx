import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { memberIndex, memberTone } from './memberTone';
import { doneWho } from '@/domain/checkin';
import { timeLabel } from '@/domain/kst';
import type { CheckinLog, SpaceMember } from '@/domain/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** '엄마·아빠 함께 · 07:39 완료' 한 줄. 점은 행위자 tone, 함께면 두 번째 tone 이 겹친다. 오늘 탭 DoneCard·캘린더 공통. */
export function DoneWhoLine({ log, members, suffix, testID, numberOfLines }: { log: CheckinLog; members: SpaceMember[]; suffix?: string; testID?: string; numberOfLines?: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { withMembers, together, who } = doneWho(log, members);
  const tone = memberTone(colors, memberIndex(members, log.actor_user_id));
  const tone2 = together ? memberTone(colors, memberIndex(members, withMembers[0].user_id)) : tone;
  const time = timeLabel(new Date(log.checked_at));
  return (
    <View style={styles.whoRow} testID={testID}>
      <View style={[styles.dot, { backgroundColor: tone.solid }]} />
      {together ? <View style={[styles.dot, { backgroundColor: tone2.solid, marginLeft: -2 }]} /> : null}
      <Text style={styles.sub} numberOfLines={numberOfLines}>{t('today.whoTimeDone', { who, time })}{suffix ?? ''}</Text>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  whoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, minWidth: 0 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 4, flexShrink: 0 },
  sub: { fontSize: 12, lineHeight: 16, color: colors.textSoft, flexShrink: 1, minWidth: 0 },
});
