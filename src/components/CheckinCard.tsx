import React, { useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, FadeIn } from './ui';
import { memberIndex, memberTone } from './Bars';
import { WithMemberSheet } from './WithMemberSheet';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem, type SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatWindow } from '@/domain/timeWindow';
import { t } from '@/i18n';

/** 미완료 체크인 카드. 이 카드 주변에는 광고를 두지 않는다. */
export function CheckinCard({ item, isNext, inWindow, onCheck, members = [], currentUserId = '' }: {
  item: ScheduleItem; isNext?: boolean; inWindow?: boolean; onCheck: (note: string, withIds?: string[]) => void;
  members?: SpaceMember[]; currentUserId?: string;
}) {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const [withIds, setWithIds] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const candidates = members.filter((m) => m.user_id !== currentUserId);
  const toggleWith = () => {
    if (withIds.length > 0) { setWithIds([]); return; }
    if (candidates.length === 1) setWithIds([candidates[0].user_id]);
    else if (candidates.length > 1) setPicking(true);
  };
  const [scale] = useState(() => new Animated.Value(1));
  const press = (to: number) => Animated.spring(scale, { toValue: to, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 0 }).start();

  return (
    <FadeIn>
      <View style={[styles.card, isNext && styles.next]} testID={isNext ? 'next-card' : undefined}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.meta}>
              <Text style={[styles.time, isNext && { color: colors.primary }]}>{formatWindow(item)}</Text>
              {isNext ? <Badge tone="accent" label={t('today.nextUp')} icon="flag" /> : null}
              {inWindow ? <Badge tone="sage" label={t('today.goodTimeNow')} icon="time-outline" testID={`good-time-${item.id}`} /> : null}
              <Badge label={`${CATEGORY_EMOJI[item.category]} ${CATEGORY_LABEL[item.category]}`} tone="honey" />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Pressable testID={`memo-toggle-${item.id}`} accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={styles.memoLink} hitSlop={6}>
              <Ionicons name={open ? 'close-circle-outline' : 'create-outline'} size={16} color={colors.textSoft} />
              <Text style={styles.memoText}>{open ? t('today.memoClose') : t('today.memoAdd')}</Text>
            </Pressable>
          </View>
          {candidates.length > 0 ? (
            <Pressable
              testID={`with-toggle-${item.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: withIds.length > 0 }}
              accessibilityLabel={t('today.doneTogether')}
              onPress={toggleWith}
              style={[styles.withChip, withIds.length > 0 && styles.withChipOn]}
            >
              {withIds.length > 0 ? (
                <View style={styles.dots}>
                  {[currentUserId, ...withIds].map((id, i) => (
                    <View key={id} style={[styles.miniDot, i > 0 && { marginLeft: -5 }, { backgroundColor: memberTone(colors, memberIndex(members, id)).solid }]} />
                  ))}
                </View>
              ) : <Ionicons name="people-outline" size={16} color={colors.textSoft} />}
              <Text style={styles.withText}>{t('today.together')}</Text>
            </Pressable>
          ) : null}
          <Animated.View style={{ transform: [{ scale }] }}>
            <Pressable
              testID={`checkin-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={t('today.doneA11y', { title: item.title })}
              onPressIn={() => press(0.95)}
              onPressOut={() => press(1)}
              onPress={() => { Keyboard.dismiss(); onCheck(note, withIds.length > 0 ? withIds : undefined); setNote(''); setOpen(false); setWithIds([]); }}
              hitSlop={6}
              style={styles.checkBtn}
            >
              <View style={styles.checkCircle}>
                <Ionicons name="checkmark-outline" size={20} color={colors.primary} />
              </View>
              <Text style={styles.checkText}>{t('common.done')}</Text>
            </Pressable>
          </Animated.View>
        </View>
        {open ? <TextInput testID={`note-${item.id}`} value={note} onChangeText={setNote} placeholder={t('today.memoPlaceholder')} placeholderTextColor={colors.textSoft} style={styles.input} maxLength={80} keyboardAppearance={keyboardAppearance} returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} /> : null}
        <WithMemberSheet visible={picking} members={members} currentUserId={currentUserId} selected={withIds} onChange={setWithIds} onClose={() => setPicking(false)} />
      </View>
    </FadeIn>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  next: { borderWidth: 2, borderColor: colors.primary, ...shadow.lifted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  time: { fontSize: 15, fontWeight: '800', color: colors.textSoft, flexShrink: 1 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  memoLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, alignSelf: 'flex-start' },
  memoText: { fontSize: 13, color: colors.textSoft, fontWeight: '600' },
  withChip: { minHeight: touch.min, minWidth: touch.min, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  withChipOn: { backgroundColor: colors.sageSoft, borderColor: colors.sageLine },
  withText: { fontSize: 12, fontWeight: '700', color: colors.text },
  dots: { flexDirection: 'row', alignItems: 'center' },
  miniDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.card },
  checkBtn: { alignItems: 'center', gap: 2, minWidth: touch.min },
  checkCircle: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sageSoft, borderWidth: 1.5, borderColor: colors.sageLine },
  checkText: { color: colors.textSoft, fontWeight: '600', fontSize: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, backgroundColor: colors.bg, color: colors.text, minHeight: touch.min },
});
