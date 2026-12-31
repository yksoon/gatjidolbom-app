import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, H2, Screen, Soft } from '@/components/ui';
import { CheckinCard } from '@/components/CheckinCard';
import { memberIndex, memberTone } from '@/components/memberTone';
import { BabyDaysLine } from '@/components/BabyDaysLine';
import { DueConsentGate } from '@/components/DueConsentGate';
import { DoneCard } from '@/components/DoneCard';
import { CategorySummary, type CategoryCount } from '@/components/CategorySummary';
import { useInviteLinkNotice } from '@/hooks/useInviteLinkNotice';
import { useDonePulse } from '@/hooks/useDonePulse';
import { useStoreReviewPrompt } from '@/hooks/useStoreReviewPrompt';
import { DonePulse } from '@/components/DonePulse';
import { completeHaptic } from '@/native/haptics';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { completionRate, itemsForDate, logsForItemOnDate } from '@/domain/schedule';
import { PushPromptCard } from '@/components/PushPromptCard';
import { QuickLogSheet } from '@/components/QuickLogSheet';
import { splitToday } from '@/domain/today';
import { formatWindow, timeStatus } from '@/domain/timeWindow';
import { useNowHHmm } from '@/hooks/useNowHHmm';
import { CATEGORIES, CATEGORY_LABEL } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';
import { KstNotice } from '@/components/KstNotice';
import { ShortcutNotice } from '@/components/ShortcutNotice';
import { useShortcutNotice } from '@/store/useShortcutNotice';

const PREVIEW_COUNT = 2;

/** 부드러운 상태 전환. 웹에서는 no-op 이므로 안전하다. */
function smooth() {
  try {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  } catch {
    /* 미지원 환경 */
  }
}

/** 오늘 탭: 배너는 Screen banner로 스크롤 영역 밖 최하단(탭바 위)에만, free 플랜만. 완료 버튼과 인접 금지(원탭 완료 동선 보호), 분할 열 안·레일 옆 배너 금지. */
export default function TodayScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { split } = useLayoutMode();
  const { fontScale } = useWindowDimensions();
  const tlTimeWidth = Math.round(96 * Math.min(fontScale, 1.5));
  const { ready, space, members = [], schedule = [], logs = [], currentUserId, checkIn, toggleReaction, switchUser, undoCheckin, quickLog, leaveCheckin, setCheckinWith, error, pullRefresh, refreshing } = useApp();
  const key = useToday((s) => s.todayKey);
  const nowHHmm = useNowHHmm();
  const view = useMemo(() => splitToday(schedule, logs, key, nowHHmm), [schedule, logs, key, nowHHmm]);
  const rate = completionRate(schedule, logs, key);
  // 분할 모드 왼쪽 칸용: 오늘 일정의 카테고리별 완료 현황(기존 데이터만 사용)
  const todayItems = itemsForDate(schedule, key);
  const catRows: CategoryCount[] = CATEGORIES.map((category) => {
    const its = todayItems.filter((i) => i.category === category);
    return { category, total: its.length, done: its.filter((i) => logsForItemOnDate(logs, i.id, key).length > 0).length };
  });
  const noticeId = useShortcutNotice((s) => s.notice?.id ?? null);
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const pulse = useDonePulse();
  const review = useStoreReviewPrompt(logs, currentUserId, key, ready);
  const [toast, setToast] = useState<string | null>(null);
  useInviteLinkNotice(space?.invite_code, setToast, t('invite.alreadyInSpace'));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!ready || !space) return <Screen onRefresh={pullRefresh} refreshing={refreshing}><Soft>{t('today.loading')}</Soft></Screen>;

  const shown = expanded ? view.doneLogs : view.doneLogs.slice(0, PREVIEW_COUNT);
  const hidden = view.doneLogs.length - shown.length;
  const titleOf = (l: (typeof logs)[number]) => {
    const it = schedule.find((i) => i.id === l.schedule_item_id);
    return it ? it.title : l.note || CATEGORY_LABEL[l.category];
  };
  const onQuick = async (k: string, withIds?: string[]) => {
    setSheet(false);
    smooth();
    await quickLog(k, withIds);
    setToast(t('today.quickToast'));
  };

  return (
    <Screen banner scrollToTopKey={noticeId} onTouchStart={review.onTouchStart} onRefresh={pullRefresh} refreshing={refreshing} overlay={<DonePulse visible={pulse.visible} pulseKey={pulse.pulseKey} label={t('today.donePulse')} />} aside={<>
      <PushPromptCard />
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.family} numberOfLines={1} testID="family-name">{space.name}</Text>
          <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: rate.percent }}>
            <View style={[styles.fill, { width: `${rate.percent}%` }]} />
          </View>
          <Text style={styles.progress} testID="progress-label">{t('today.progress', { done: rate.done, total: rate.total, percent: rate.percent })}</Text>
        </View>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {members.filter((m) => m.role === 'parent').map((m) => {
            const on = m.user_id === currentUserId;
            const tint = memberTone(colors, memberIndex(members, m.user_id)).solid;
            return (
              <Pressable key={m.user_id} testID={`switch-${m.user_id}`} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => switchUser(m.user_id)} hitSlop={{ top: 4, bottom: 4 }} style={[styles.seg, on && { backgroundColor: tint }]}>
                <Text style={[styles.segText, on && { color: colors.onPastel }]}>{m.display_name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <KstNotice />

      <BabyDaysLine space={space} todayKey={key} />
      <DueConsentGate todayKey={key} />

      {error ? <Soft style={{ color: colors.coralDark }}>{error}</Soft> : null}

      {split ? <CategorySummary title={t('today.summaryTitle')} rows={catRows} showDone testID="today-summary" /> : null}
      {split ? (
        <Card>
          <H2>{t('today.flowTitle')}</H2>
          {todayItems.length === 0 ? <Soft>{t('today.restDayToday')}</Soft> : null}
          {todayItems.map((it) => {
            const done = logsForItemOnDate(logs, it.id, key).length > 0;
            return (
              <View key={it.id} style={styles.tlRow} testID={`timeline-${it.id}`}>
                <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? colors.primary : colors.warmGray} />
                <Text style={[styles.tlTime, { width: tlTimeWidth }]} numberOfLines={2}>{formatWindow(it)}</Text>
                <View style={styles.tlBody}>
                  <Text style={[styles.tlTitle, done && { color: colors.textSoft }]} numberOfLines={1}>{it.title}</Text>
                  {!done && timeStatus(it, nowHHmm) === 'now' ? <Text style={styles.tlNow} testID={`timeline-good-time-${it.id}`} accessibilityLabel={t('today.goodTimeNow')}>{t('today.goodTimeNow')}</Text> : null}
                  {!done && timeStatus(it, nowHHmm) === 'passed' ? <Text style={styles.tlPassed} testID={`timeline-passed-${it.id}`} accessibilityLabel={t('today.timePassed')}>{t('today.timePassed')}</Text> : null}
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
    </>}>
      <ShortcutNotice />
      <View style={styles.sectionHead}>
        <H2>{t('today.pendingTitle')}{view.pending.length ? ` (${view.pending.length})` : ''}</H2>
        <Pressable testID="quick-log-open" accessibilityRole="button" onPress={() => setSheet(true)} style={styles.quickBtn}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={styles.quickText}>{t('today.quickLog')}</Text>
        </Pressable>
      </View>
      {view.pending.length === 0 ? (
        <View style={styles.celebrate} testID="celebrate-banner">
          <Ionicons name={rate.total === 0 ? 'leaf' : 'sparkles'} size={22} color={colors.accent} />
          <Text style={styles.emptyText}>{rate.total === 0 ? t('today.restDayToday') : t('today.allDone')}</Text>
        </View>
      ) : null}
      {view.pending.map((it) => (
        <CheckinCard key={it.id} item={it} isNext={it.id === view.nextId} status={timeStatus(it, nowHHmm)} members={members} currentUserId={currentUserId ?? ''} onCheck={(note, withIds) => { smooth(); void (async () => { if (await checkIn(it.id, note, withIds)) { completeHaptic(); pulse.show(); review.schedule(); } else review.noteError(); })(); }} />
      ))}

      {view.doneLogs.length > 0 ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <H2>{`${t('today.doneTitle')} (${view.doneLogs.length})`}</H2>
          {shown.map((l) => (
            <DoneCard key={l.id} log={l} title={titleOf(l)} members={members} currentUserId={currentUserId ?? ''} onReact={toggleReaction} onUndo={(id) => { smooth(); void undoCheckin(id); }} onLeave={(id) => { smooth(); void leaveCheckin(id); }} onChangeWith={(id, ids) => { void setCheckinWith(id, ids); }} />
          ))}
          {view.doneLogs.length > PREVIEW_COUNT ? (
            <Pressable testID="done-toggle" accessibilityRole="button" onPress={() => { smooth(); setExpanded((e) => !e); }} style={styles.moreBtn}>
              <Text style={styles.moreText}>{expanded ? t('today.collapse') : t('today.showMore', { hidden })}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {toast ? <Text style={styles.toast} testID="toast">{toast}</Text> : null}
      <QuickLogSheet visible={sheet} onClose={() => setSheet(false)} onPick={onQuick} members={members} currentUserId={currentUserId ?? ''} />
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  family: { fontSize: 22, fontWeight: '800', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.sand, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  progress: { fontSize: 12, color: colors.textSoft, fontWeight: '600' },
  segment: { flexDirection: 'row', backgroundColor: colors.sand, borderRadius: radius.pill, padding: 3 },
  seg: { minHeight: 38, minWidth: 52, paddingHorizontal: 12, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 14, fontWeight: '700', color: colors.textSoft },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  quickBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: touch.min, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.sageSoft, borderWidth: 1, borderColor: colors.sageLine },
  quickText: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  celebrate: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: radius.lg, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentLine },
  emptyText: { fontSize: 15, fontWeight: '700', color: colors.text },
  moreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: touch.min },
  moreText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  tlRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 32, paddingVertical: 2 },
  tlBody: { flex: 1, gap: 1 },
  tlTime: { fontSize: 13, fontWeight: '700', color: colors.primary, fontVariant: ['tabular-nums'], flexShrink: 0 },
  tlNow: { fontSize: 12, fontWeight: '700', color: colors.sageDark },
  tlPassed: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  tlTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  toast: { textAlign: 'center', color: colors.sageDark, fontSize: 13, fontWeight: '600', backgroundColor: colors.sageSoft, padding: 10, borderRadius: radius.md },
});
