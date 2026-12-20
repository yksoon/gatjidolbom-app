import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { H2, Soft } from '@/components/ui';
import { useTheme, useThemedStyles, touch, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 할 일 탭의 섹션: 제목 + 개수. collapsible 이면 눌러서 접고 펼친다(a11y expanded). 완료·사람 표시 없음. */
export function TodoSection({ title, count, testID, collapsible, collapsed, onToggle, children }: {
  title: string; count: number; testID: string;
  collapsible?: boolean; collapsed?: boolean; onToggle?: () => void;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const head = (
    <View style={styles.head}>
      <H2>{title}</H2>
      <Soft>{t('todo.count', { count })}</Soft>
      {collapsible ? <Ionicons name={collapsed ? 'chevron-down' : 'chevron-up'} size={18} color={colors.warmGray} /> : null}
    </View>
  );
  return (
    <View style={styles.section} testID={testID}>
      {collapsible ? (
        <Pressable testID={`${testID}-toggle`} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: !collapsed }} onPress={onToggle} style={styles.toggle}>{head}</Pressable>
      ) : head}
      {collapsed ? null : children}
    </View>
  );
}

const makeStyles = (_: Theme) => StyleSheet.create({
  section: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggle: { minHeight: touch.min, justifyContent: 'center' },
});
