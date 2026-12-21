import React, { useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, FadeIn } from './ui';
import { memberIndex, memberTone } from './memberTone';
import { CardMetaRow } from './CardMetaRow';
import { WithMemberSheet } from './WithMemberSheet';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type ScheduleItem, type SpaceMember } from '@/domain/types';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { formatWindow, type TimeStatus } from '@/domain/timeWindow';
import { t } from '@/i18n';

/** 미완료 체크인 카드. 이 카드 주변에는 광고를 두지 않는다. */
export function CheckinCard({ item, isNext, status, onCheck, members = [], currentUserId = '' }: {
  item: ScheduleItem; isNext?: boolean; status?: TimeStatus; onCheck: (note: string, withIds?: string[]) => void;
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
        {isNext ? (
          <View style={styles.nextTab} pointerEvents="none" testID="next-badge">
            <Badge tone="accent" label={t('today.nextUp')} icon="flag" />
          </View>
        ) : null}
        <CardMetaRow testID="card-meta-row" time={formatWindow(item)} category={`${CATEGORY_EMOJI[item.category]} ${CATEGORY_LABEL[item.category]}`} emphasized={isNext} />
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.title}>{item.title}</Text>
            <View style={styles.footer}>
              <Pressable testID={`memo-toggle-${item.id}`} accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={styles.memoLink} hitSlop={6}>
                <Ionicons name={open ? 'close-circle-outline' : 'create-outline'} size={16} color={colors.textSoft} />
                <Text style={styles.memoText}>{open ? t('today.memoClose') : t('today.memoAdd')}</Text>
              </Pressable>
              {status === 'now' ? (
                <View style={styles.slot}>
                  <Badge tone="sage" label={t('today.goodTimeNow')} icon="time-outline" testID={`good-time-${item.id}`} />
                </View>
              ) : status === 'passed' ? (
                <View style={styles.slot}>
                  <Badge tone="sand" label={t('today.timePassed')} icon="hourglass-outline" testID={`time-passed-${item.id}`} />
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.actions}>
            {candidates.length > 0 ? (
              <Pressable
                testID={`with-toggle-${item.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: withIds.length > 0 }}
                accessibilityLabel={t('today.doneTogether')}
                onPress={toggleWith}
                hitSlop={4}
                style={styles.actBtn}
              >
                <View style={[styles.circle, styles.withCircle, withIds.length > 0 && styles.withCircleOn]}>
                  {withIds.length > 0 ? (
                    <View style={styles.dots}>
                      {[currentUserId, ...withIds].map((id, i) => (
                        <View key={id} style={[styles.miniDot, i > 0 && { marginLeft: -5 }, { backgroundColor: memberTone(colors, memberIndex(members, id)).solid }]} />
                      ))}
                    </View>
                  ) : <Ionicons name="people-outline" size={20} color={colors.textSoft} />}
                </View>
                <Text style={styles.actText} numberOfLines={1}>{t('today.together')}</Text>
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
                style={styles.actBtn}
              >
                <View style={[styles.circle, styles.checkCircle]}>
                  <Ionicons name="checkmark-outline" size={20} color={colors.primary} />
                </View>
                <Text style={styles.actText} numberOfLines={1}>{t('common.done')}</Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
        {open ? <TextInput testID={`note-${item.id}`} value={note} onChangeText={setNote} placeholder={t('today.memoPlaceholder')} placeholderTextColor={colors.textSoft} style={styles.input} maxLength={80} keyboardAppearance={keyboardAppearance} returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} /> : null}
        <WithMemberSheet visible={picking} members={members} currentUserId={currentUserId} selected={withIds} onChange={setWithIds} onClose={() => setPicking(false)} />
      </View>
    </FadeIn>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  next: { borderWidth: 2, borderColor: colors.primary, marginTop: 14, ...shadow.lifted },
  nextTab: { position: 'absolute', top: -13, left: 12, zIndex: 2, elevation: 6, minHeight: 24, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text },
  footer: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8, rowGap: 4 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  memoLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, alignSelf: 'flex-start' },
  memoText: { fontSize: 13, color: colors.textSoft, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  actBtn: { alignItems: 'center', gap: 2, width: 56 },
  circle: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center' },
  withCircle: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg },
  withCircleOn: { backgroundColor: colors.sageSoft, borderColor: colors.sageLine },
  dots: { flexDirection: 'row', alignItems: 'center' },
  miniDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.card },
  checkCircle: { backgroundColor: colors.sageSoft, borderWidth: 1.5, borderColor: colors.sageLine },
  actText: { color: colors.textSoft, fontWeight: '600', fontSize: 12, lineHeight: 16 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, backgroundColor: colors.bg, color: colors.text, minHeight: touch.min },
});
