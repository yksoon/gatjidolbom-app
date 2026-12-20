import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet, Soft } from './ui';
import { memberIndex, memberTone } from './memberTone';
import type { SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 함께한 사람 체크박스 목록 (시트·퀵로그에서 공용). 광고 없음. */
export function WithMemberList({ members, candidates, selected, onChange }: {
  members: SpaceMember[]; candidates: SpaceMember[]; selected: string[]; onChange: (ids: string[]) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <View style={styles.list}>
      {candidates.map((m) => {
        const on = selected.includes(m.user_id);
        const tone = memberTone(colors, memberIndex(members, m.user_id));
        return (
          <Pressable
            key={m.user_id}
            testID={`with-${m.user_id}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => toggle(m.user_id)}
            style={[styles.row, on && { backgroundColor: tone.soft, borderColor: tone.line }]}
          >
            <View style={[styles.dot, { backgroundColor: tone.solid }]} />
            <Text style={styles.name}>{m.display_name}</Text>
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.primary : colors.warmGray} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** '함께한 사람' 고르기 바텀시트. */
export function WithMemberSheet({ visible, members, currentUserId, selected, onChange, onClose }: {
  visible: boolean; members: SpaceMember[]; currentUserId: string; selected: string[];
  onChange: (ids: string[]) => void; onClose: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const candidates = members.filter((m) => m.user_id !== currentUserId);
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="with-member-sheet" title={t('flow.withTitle')}>
      <Soft>{t('flow.withDesc')}</Soft>
      <WithMemberList members={members} candidates={candidates} selected={selected} onChange={onChange} />
      <Pressable testID="with-done" accessibilityRole="button" onPress={onClose} style={styles.done}>
        <Text style={styles.doneText}>{t('common.ok')}</Text>
      </Pressable>
    </BottomSheet>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  list: { gap: 8, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch.min, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  done: { minHeight: touch.min, marginTop: 8, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
});
