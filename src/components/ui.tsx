import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@/theme';

/** 인셋은 react-native-safe-area-context 로만 처리한다 (Edge-to-Edge). */
export function Screen({ children, header, scroll = true }: { children: React.ReactNode; header?: React.ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </View>
  );
}

export function Card({ children, style, warm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; warm?: boolean }) {
  return <View style={[styles.card, warm && { backgroundColor: colors.cardWarm }, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h1}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h2}>{children}</Text>;
}
export function Soft({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.soft, style]}>{children}</Text>;
}

export function Badge({ label, tone = 'sage' }: { label: string; tone?: 'sage' | 'coral' | 'sand' }) {
  const bg = tone === 'sage' ? colors.sageSoft : tone === 'coral' ? colors.coralSoft : colors.sand;
  const fg = tone === 'sage' ? colors.sageDark : tone === 'coral' ? colors.coralDark : colors.textSoft;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress, testID, tone = 'sage' }: { label: string; selected?: boolean; onPress?: () => void; testID?: string; tone?: 'sage' | 'coral' }) {
  const on = tone === 'sage' ? colors.sage : colors.coral;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: on, borderColor: on }]}
    >
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, tone = 'sage', testID, disabled }: { label: string; onPress?: () => void; tone?: 'sage' | 'coral' | 'ghost'; testID?: string; disabled?: boolean }) {
  const bg = tone === 'sage' ? colors.sage : tone === 'coral' ? colors.coral : 'transparent';
  const fg = tone === 'ghost' ? colors.sageDark : '#fff';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: pressed || disabled ? 0.7 : 1 }, tone === 'ghost' && { borderWidth: 1, borderColor: colors.border }]}
    >
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 8 },
  h1: { fontSize: 24, fontWeight: '800', color: colors.text },
  h2: { fontSize: 17, fontWeight: '700', color: colors.text },
  soft: { fontSize: 13, color: colors.textSoft, lineHeight: 19 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipText: { fontSize: 13, color: colors.text, fontWeight: '600' },
  btn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '700' },
});
