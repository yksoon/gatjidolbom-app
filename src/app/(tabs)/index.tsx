import React, { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { H2, Screen, Soft } from '@/components/ui';
import { CheckinCard } from '@/components/CheckinCard';
import { memberIndex, memberTone } from '@/components/Bars';
import { BabyDaysLine } from '@/components/BabyDaysLine';
import { DoneCard } from '@/components/DoneCard';
import { PushPromptCard } from '@/components/PushPromptCard';
import { QuickLogSheet } from '@/components/QuickLogSheet';
import { completionRate } from '@/domain/schedule';
import { splitToday } from '@/domain/today';
import { CATEGORY_LABEL } from '@/domain/types';
import { useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

const PREVIEW_COUNT = 2;

/** 부드러운 상태 전환. 웹에서는 no-op 이므로 안전하다. */
function smooth() {
  try {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  } catch {
    /* 미지원 환경 */
  }
}

/** 오늘 탭: 광고를 절대 두지 않는다 (원탭 체크인 동선 보호). */
export default function TodayScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { ready, space, members = [], schedule = [], logs = [], currentUserId, checkIn, toggleReaction, switchUser, undoCheckin, quickLog, leaveCheckin, setCheckinWith, error, pullRefresh, refreshing } = useApp();
  const key = useToday((s) => s.todayKey);
  const view = useMemo(() => splitToday(schedule, logs, key), [schedule, logs, key]);
  const rate = completionRate(schedule, logs, key);
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!ready || !space) return <Screen onRefresh={pullRefresh} refreshing={refreshing}><Soft>우리 가족 공간을 불러오고 있어요…</Soft></Screen>;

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
    setToast('빠른 기록을 남겼어요. 잘못 눌렀다면 완료 목록에서 되돌릴 수 있어요.');
  };

  return (
    <Screen banner onRefresh={pullRefresh} refreshing={refreshing}>
      <PushPromptCard />
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.family} numberOfLines={1} testID="family-name">{space.name}</Text>
          <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: rate.percent }}>
            <View style={[styles.fill, { width: `${rate.percent}%` }]} />
          </View>
          <Text style={styles.progress} testID="progress-label">오늘 {rate.done}/{rate.total} · {rate.percent}%</Text>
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

      <BabyDaysLine space={space} todayKey={key} />

      {error ? <Soft style={{ color: colors.coralDark }}>{error}</Soft> : null}

      <View style={styles.sectionHead}>
        <H2>지금 챙길 돌봄{view.pending.length ? ` (${view.pending.length})` : ''}</H2>
        <Pressable testID="quick-log-open" accessibilityRole="button" onPress={() => setSheet(true)} style={styles.quickBtn}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={styles.quickText}>빠른 기록</Text>
        </Pressable>
      </View>
      {view.pending.length === 0 ? (
        <View style={styles.celebrate} testID="celebrate-banner">
          <Ionicons name={rate.total === 0 ? 'leaf' : 'sparkles'} size={22} color={colors.accent} />
          <Text style={styles.emptyText}>{rate.total === 0 ? '오늘은 쉬어가는 날이에요' : '오늘 챙길 돌봄을 모두 함께 해냈어요'}</Text>
        </View>
      ) : null}
      {view.pending.map((it) => (
        <CheckinCard key={it.id} item={it} isNext={it.id === view.nextId} members={members} currentUserId={currentUserId ?? ''} onCheck={(note, withIds) => { smooth(); void checkIn(it.id, note, withIds); }} />
      ))}

      {view.doneLogs.length > 0 ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <H2>{`완료한 돌봄 (${view.doneLogs.length})`}</H2>
          {shown.map((l) => (
            <DoneCard key={l.id} log={l} title={titleOf(l)} members={members} currentUserId={currentUserId ?? ''} onReact={toggleReaction} onUndo={(id) => { smooth(); void undoCheckin(id); }} onLeave={(id) => { smooth(); void leaveCheckin(id); }} onChangeWith={(id, ids) => { void setCheckinWith(id, ids); }} />
          ))}
          {view.doneLogs.length > PREVIEW_COUNT ? (
            <Pressable testID="done-toggle" accessibilityRole="button" onPress={() => { smooth(); setExpanded((e) => !e); }} style={styles.moreBtn}>
              <Text style={styles.moreText}>{expanded ? '접기' : `이전 완료 기록 더보기 (${hidden})`}</Text>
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
  toast: { textAlign: 'center', color: colors.sageDark, fontSize: 13, fontWeight: '600', backgroundColor: colors.sageSoft, padding: 10, borderRadius: radius.md },
});
