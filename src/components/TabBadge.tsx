import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useThemedStyles, type Theme } from '@/theme';

/** 탭바·레일·분할 pill 공통 뱃지(coral 작은 원). count 가 없으면 아무것도 그리지 않는다. */
export function TabBadge({ count, testID }: { count?: number; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  if (!count) return null;
  return (
    <View style={[styles.badge, count > 9 && styles.wide]} testID={testID} accessible={false} importantForAccessibility="no-hide-descendants">
      <Text style={styles.text}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  badge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.badge, alignItems: 'center', justifyContent: 'center' },
  wide: { paddingHorizontal: 5 },
  text: { color: colors.onBadge, fontSize: 11, fontWeight: '800', lineHeight: 14 },
});
