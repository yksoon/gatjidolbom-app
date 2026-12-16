import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet, Soft, type IconName } from './ui';
import { WithMemberList } from './WithMemberSheet';
import { QUICK_LOG_OPTIONS } from '@/domain/checkin';
import type { SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const ICONS: Record<string, IconName> = {
  diaper: 'sparkles-outline',
  medicine: 'medkit-outline',
  outing: 'walk-outline',
  feeding: 'restaurant-outline',
  nap: 'moon-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

/** 빠른 기록: 버튼 -> 카테고리 탭 즉시 기록 (2탭). 상단 '나 혼자 / 함께' 선택(기본 나 혼자). */
export function QuickLogSheet({ visible, onClose, onPick, members = [], currentUserId = '' }: {
  visible: boolean; onClose: () => void; onPick: (key: string, withIds?: string[]) => void;
  members?: SpaceMember[]; currentUserId?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const candidates = members.filter((m) => m.user_id !== currentUserId);
  const [together, setTogether] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  // 시트가 열릴 때 '나 혼자'로 초기화 (렌더 중 이전 visible 비교)
  const [prevVisible, setPrevVisible] = useState(visible);
  if (prevVisible !== visible) {
    setPrevVisible(visible);
    if (visible) { setTogether(false); setIds([]); }
  }
  const choose = (t: boolean) => {
    setTogether(t);
    setIds(t && candidates.length === 1 ? [candidates[0].user_id] : []);
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="quick-log-sheet" title={t('flow.quickTitle')}>
      <Soft>{t('flow.quickDesc')}</Soft>
      {candidates.length > 0 ? (
        <View style={styles.segment} accessibilityRole="radiogroup">
          {([false, true] as const).map((tg) => (
            <Pressable key={String(tg)} testID={tg ? 'quick-together' : 'quick-solo'} accessibilityRole="radio" accessibilityState={{ selected: together === tg }} onPress={() => choose(tg)} style={[styles.seg, together === tg && styles.segOn]}>
              <Text style={[styles.segText, together === tg && { color: colors.onPrimary }]}>{tg ? t('today.together') : t('flow.solo')}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {together && candidates.length > 1 ? <WithMemberList members={members} candidates={candidates} selected={ids} onChange={setIds} /> : null}
      <View style={styles.grid}>
        {QUICK_LOG_OPTIONS.map((o) => (
          <Pressable key={o.key} testID={`quick-${o.key}`} accessibilityRole="button" onPress={() => onPick(o.key, together && ids.length > 0 ? ids : undefined)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
            <Ionicons name={ICONS[o.key]} size={28} color={colors.primary} />
            <Text style={styles.label}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.sand, borderRadius: radius.pill, padding: 3, gap: 3 },
  seg: { flex: 1, minHeight: touch.min - 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.primary },
  segText: { fontSize: 14, fontWeight: '700', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 88, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text },
});
