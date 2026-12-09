import React, { useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, FadeIn } from './ui';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

/** 미완료 체크인 카드. 이 카드 주변에는 광고를 두지 않는다. */
export function CheckinCard({ item, isNext, onCheck }: { item: ScheduleItem; isNext?: boolean; onCheck: (note: string) => void }) {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const press = (to: number) => Animated.spring(scale, { toValue: to, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 0 }).start();

  return (
    <FadeIn>
      <View style={[styles.card, isNext && styles.next]} testID={isNext ? 'next-card' : undefined}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.meta}>
              <Text style={[styles.time, isNext && { color: colors.primary }]}>{item.scheduled_time}</Text>
              {isNext ? <Badge tone="accent" label="다음 순서" icon="flag" /> : null}
              <Badge label={`${CATEGORY_EMOJI[item.category]} ${CATEGORY_LABEL[item.category]}`} tone="honey" />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Pressable testID={`memo-toggle-${item.id}`} accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={styles.memoLink} hitSlop={6}>
              <Ionicons name={open ? 'close-circle-outline' : 'create-outline'} size={16} color={colors.textSoft} />
              <Text style={styles.memoText}>{open ? '메모 닫기' : '메모 추가'}</Text>
            </Pressable>
          </View>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Pressable
              testID={`checkin-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${item.title} 완료`}
              onPressIn={() => press(0.95)}
              onPressOut={() => press(1)}
              onPress={() => { Keyboard.dismiss(); onCheck(note); setNote(''); setOpen(false); }}
              hitSlop={6}
              style={styles.checkBtn}
            >
              <View style={styles.checkCircle}>
                <Ionicons name="checkmark-outline" size={20} color={colors.primary} />
              </View>
              <Text style={styles.checkText}>완료</Text>
            </Pressable>
          </Animated.View>
        </View>
        {open ? <TextInput testID={`note-${item.id}`} value={note} onChangeText={setNote} placeholder="한 줄 메모 (선택)" placeholderTextColor={colors.textSoft} style={styles.input} maxLength={80} keyboardAppearance={keyboardAppearance} returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} /> : null}
      </View>
    </FadeIn>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  next: { borderWidth: 2, borderColor: colors.primary, ...shadow.lifted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  time: { fontSize: 15, fontWeight: '800', color: colors.textSoft },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  memoLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, alignSelf: 'flex-start' },
  memoText: { fontSize: 13, color: colors.textSoft, fontWeight: '600' },
  checkBtn: { alignItems: 'center', gap: 2, minWidth: touch.min },
  checkCircle: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sageSoft, borderWidth: 1.5, borderColor: colors.sageLine },
  checkText: { color: colors.textSoft, fontWeight: '600', fontSize: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, backgroundColor: colors.bg, color: colors.text, minHeight: touch.min },
});
