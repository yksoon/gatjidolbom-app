import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet, Soft, type IconName } from './ui';
import { QUICK_LOG_OPTIONS } from '@/domain/checkin';
import { radius, useTheme, useThemedStyles, type Theme } from '@/theme';

const ICONS: Record<string, IconName> = {
  diaper: 'sparkles-outline',
  medicine: 'medkit-outline',
  outing: 'walk-outline',
  feeding: 'restaurant-outline',
  nap: 'moon-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

/** 빠른 기록: 버튼 -> 카테고리 탭 즉시 기록 (2탭). */
export function QuickLogSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (key: string) => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="quick-log-sheet" title="무엇을 했나요?">
      <Soft>누르면 바로 지금 시각으로 기록돼요.</Soft>
      <View style={styles.grid}>
        {QUICK_LOG_OPTIONS.map((o) => (
          <Pressable key={o.key} testID={`quick-${o.key}`} accessibilityRole="button" onPress={() => onPick(o.key)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
            <Ionicons name={ICONS[o.key]} size={28} color={colors.primary} />
            <Text style={styles.label}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 88, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text },
});
