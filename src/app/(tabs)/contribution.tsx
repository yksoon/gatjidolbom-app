import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BannerAdSlot } from '@/components/BannerAdSlot';
import { Legend, SplitBar } from '@/components/Bars';
import { PaywallModal } from '@/components/PaywallModal';
import { Badge, Card, Chip, H1, H2, Screen, Soft } from '@/components/ui';
import { BANNER_COPY } from '@/constants';
import { computeContribution } from '@/domain/contribution';
import { monthlySummaries, weeklyTrend } from '@/domain/report';
import { CATEGORY_EMOJI, CATEGORY_LABEL, REACTION_EMOJI, REACTION_LABEL, SLOT_LABEL, type Reaction } from '@/domain/types';
import { resolveWeight } from '@/domain/weights';
import { CATEGORIES, TIME_SLOTS } from '@/domain/types';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { archivedLogs, FREE_HISTORY_DAYS, visibleLogs } from '@/utils/plan';
import { colors, radius } from '@/theme';

type Period = 'recent' | 'archive';
type Locked = null | '30일 이전 장기 기록' | '심층 추세' | '월간 리포트 내보내기';

export default function ContributionScreen() {
  const { ready, members = [], weights = [], logs = [] } = useApp();
  const plan = usePlan();
  const [period, setPeriod] = useState<Period>('recent');
  const [locked, setLocked] = useState<Locked>(null);
  const [panel, setPanel] = useState<null | 'trend' | 'report'>(null);
  const now = useMemo(() => new Date(), []);

  const recent = useMemo(() => visibleLogs(logs, { ...plan, historyDays: FREE_HISTORY_DAYS }, now), [logs, plan, now]);
  const archive = useMemo(() => (plan.archiveEnabled ? archivedLogs(logs, now) : []), [logs, plan, now]);
  const target = period === 'recent' || !plan.archiveEnabled ? recent : archive;
  // 기본: "현재 합의 기준" 재계산 -> 설정에서 가중치를 바꾸면 즉시 반영
  const c = useMemo(() => computeContribution(target, members, weights, 'current'), [target, members, weights]);
  const ids = members.map((m) => m.user_id);

  const reactionCounts = useMemo(() => {
    const m: Record<Reaction, number> = { thanks: 0, heart: 0, night_hug: 0 };
    target.forEach((l) => l.reaction && (m[l.reaction] += 1));
    return m;
  }, [target]);
  const nonDefault = useMemo(
    () => TIME_SLOTS.flatMap((s) => CATEGORIES.map((cat) => ({ cat, s, w: resolveWeight(weights, cat, s) }))).filter((x) => x.w !== 1),
    [weights],
  );

  const gate = (feature: Exclude<Locked, null>, action: () => void) => (plan.archiveEnabled ? action() : setLocked(feature));
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.display_name ?? '';

  if (!ready) return <Screen><Soft>돌봄 흐름을 살펴보는 중이에요…</Soft></Screen>;

  return (
    <Screen
      header={
        <View style={styles.banner} testID="contribution-banner">
          <Text style={styles.bannerText}>{BANNER_COPY}</Text>
        </View>
      }
    >
      <H1>우리의 돌봄 흐름</H1>
      <View style={styles.row}>
        <Chip label={`최근 ${FREE_HISTORY_DAYS}일`} selected={period === 'recent'} onPress={() => setPeriod('recent')} testID="period-recent" />
        <Chip label={`${plan.archiveEnabled ? '' : '🔒 '}30일 이전 장기 기록`} selected={period === 'archive' && plan.archiveEnabled} onPress={() => gate('30일 이전 장기 기록', () => setPeriod('archive'))} testID="period-archive" />
      </View>

      <Card>
        <H2>분담 비율</H2>
        <Soft>현재 합의한 가중치 기준 · 함께 나눈 돌봄 {c.count}건</Soft>
        <SplitBar parts={c.members.map((m) => ({ id: m.userId, percent: m.percent }))} height={20} />
        <Legend items={c.members.map((m) => ({ name: m.name, percent: m.percent }))} />
      </Card>

      <Card>
        <H2>시간대별 흐름</H2>
        {c.bySlot.map((b) => (
          <View key={b.key} style={{ gap: 4 }} testID={`slot-${b.key}`}>
            <View style={styles.rowBetween}><Text style={styles.label}>{SLOT_LABEL[b.key]}</Text><Soft>전체의 {b.percent}%</Soft></View>
            <SplitBar parts={b.byMember.map((m) => ({ id: m.userId, percent: m.percent }))} />
            <Soft>{b.byMember.map((m) => `${nameOf(m.userId)} ${m.percent}%`).join(' · ')}</Soft>
          </View>
        ))}
      </Card>

      <Card>
        <H2>카테고리별 분담</H2>
        {c.byCategory.map((b) => (
          <View key={b.key} style={{ gap: 4 }}>
            <View style={styles.rowBetween}><Text style={styles.label}>{CATEGORY_EMOJI[b.key]} {CATEGORY_LABEL[b.key]}</Text><Soft>전체의 {b.percent}%</Soft></View>
            <SplitBar parts={b.byMember.map((m) => ({ id: m.userId, percent: m.percent }))} />
            <Soft>{b.byMember.map((m) => `${nameOf(m.userId)} ${m.percent}%`).join(' · ')}</Soft>
          </View>
        ))}
      </Card>

      <Card warm>
        <H2>우리가 함께 정한 가중치</H2>
        <Soft>힘든 시간대와 일에 더 마음을 얹기로 약속했어요.</Soft>
        <View style={styles.row}>
          {nonDefault.slice(0, 12).map((x) => <Badge key={x.cat + x.s} tone="coral" label={`${CATEGORY_LABEL[x.cat]} · ${SLOT_LABEL[x.s]} ×${x.w.toFixed(1)}`} />)}
        </View>
        <Pressable onPress={() => router.push('/settings')}><Text style={styles.link}>가중치 함께 다시 정하기 ›</Text></Pressable>
      </Card>

      <Card>
        <H2>서로에게 보낸 마음</H2>
        <View style={styles.row}>
          {(Object.keys(reactionCounts) as Reaction[]).map((r) => <Badge key={r} tone="sage" label={`${REACTION_EMOJI[r]} ${REACTION_LABEL[r]} ${reactionCounts[r]}`} />)}
        </View>
      </Card>

      <Card>
        <H2>더 깊이 돌아보기</H2>
        <View style={styles.row}>
          <Chip label={`${plan.archiveEnabled ? '' : '🔒 '}심층 추세`} onPress={() => gate('심층 추세', () => setPanel(panel === 'trend' ? null : 'trend'))} testID="open-trend" />
          <Chip label={`${plan.archiveEnabled ? '' : '🔒 '}월간 리포트 내보내기`} onPress={() => gate('월간 리포트 내보내기', () => setPanel(panel === 'report' ? null : 'report'))} testID="open-report" />
        </View>
        {plan.archiveEnabled && panel === 'trend' ? (
          <View style={{ gap: 8 }} testID="trend-panel">
            {weeklyTrend(logs, members, weights, now).map((w) => (
              <View key={w.label} style={{ gap: 2 }}>
                <View style={styles.rowBetween}><Text style={styles.label}>{w.label}</Text><Soft>{w.count}건</Soft></View>
                <SplitBar parts={w.split.map((s) => ({ id: s.userId, percent: s.percent }))} height={10} />
              </View>
            ))}
          </View>
        ) : null}
        {plan.archiveEnabled && panel === 'report' ? (
          <View style={{ gap: 10 }} testID="report-panel">
            <Soft>월간 맥락 요약 미리보기 (내보내기 전 확인용)</Soft>
            {monthlySummaries(logs, members, weights).map((m) => (
              <View key={m.month} style={styles.report}><Text style={styles.label}>{m.month}</Text><Soft>{m.text}</Soft></View>
            ))}
          </View>
        ) : null}
      </Card>

      {/* 본문을 가리지 않는 화면 최하단 배너 1개 (free 전용). 오늘 탭에는 없음. */}
      <BannerAdSlot />

      <PaywallModal visible={!!locked} feature={locked ?? ''} onClose={() => setLocked(null)} onUpgrade={() => { setLocked(null); router.push('/settings'); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.sageSoft, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  bannerText: { color: colors.sageDark, fontSize: 13, fontWeight: '700', textAlign: 'center', lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontWeight: '700', color: colors.text, fontSize: 14 },
  link: { color: colors.coralDark, fontWeight: '700', marginTop: 4 },
  report: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 4 },
});
