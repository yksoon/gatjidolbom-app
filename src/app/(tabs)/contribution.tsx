import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BalanceGauge, SplitBar } from '@/components/Bars';
import { BucketCard } from '@/components/BucketCard';
import { DEV_TOOLS_ENABLED, PAID_UPSELL_VISIBLE } from '@/config/features';
import { PaywallModal } from '@/components/PaywallModal';
import { Badge, Card, Chip, H1, H2, Screen, Soft } from '@/components/ui';
import { BANNER_COPY } from '@/constants';
import { computeContribution } from '@/domain/contribution';
import { coreWeightValue } from '@/domain/coreWeights';
import { buildInsight } from '@/domain/insight';
import { monthlySummaries, weeklyTrend } from '@/domain/report';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, REACTIONS, REACTION_EMOJI, REACTION_LABEL, SLOT_LABEL, TIME_SLOTS, type Reaction } from '@/domain/types';
import { resolveWeight } from '@/domain/weights';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { archivedLogs, FREE_HISTORY_DAYS, visibleLogs } from '@/utils/plan';
import { radius, useTheme, useThemedStyles, type Theme } from '@/theme';

type Period = 'recent' | 'archive';
type Locked = null | '30일 이전 장기 기록' | '심층 추세' | '월간 리포트 내보내기';

export default function ContributionScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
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
  const insight = useMemo(() => {
    // 이번 주(최근 7일) 기록이 충분하면 이번 주 기준, 아니면 선택한 기간 전체 기준
    const week = target.filter((l) => now.getTime() - new Date(l.checked_at).getTime() <= 7 * 86400000);
    return week.length >= 5 && period === 'recent'
      ? buildInsight(computeContribution(week, members, weights, 'current'), '이번 주')
      : buildInsight(c, period === 'recent' ? '최근 한 달' : '이 기간');
  }, [target, members, weights, c, now, period]);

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
  const nightWeight = coreWeightValue(weights, 'night');
  // 결제가 없는 출시 빌드: 무료 플랜에는 유료 잠금 UI 를 보이지 않는다.
  const showPaidUi = plan.archiveEnabled || PAID_UPSELL_VISIBLE;

  if (!ready) return <Screen><Soft>돌봄 흐름을 살펴보는 중이에요…</Soft></Screen>;

  return (
    <Screen banner>
      <H1>우리의 돌봄 흐름</H1>
      <View style={styles.hero} testID="contribution-banner">
        <Text style={styles.heroCopy}>{BANNER_COPY}</Text>
        <BalanceGauge parts={c.members.map((m) => ({ id: m.userId, name: m.name, percent: m.percent }))} empty={c.count === 0} />
        <Soft>현재 합의한 가중치 기준 · 함께 나눈 돌봄 {c.count}건</Soft>
        <View testID="insight-badge"><Badge tone="sage" icon="sparkles" label={insight} /></View>
      </View>

      <View style={styles.row}>
        <Chip label={`최근 ${FREE_HISTORY_DAYS}일`} selected={period === 'recent'} onPress={() => setPeriod('recent')} testID="period-recent" />
        {showPaidUi ? <Chip icon={plan.archiveEnabled ? undefined : 'lock-closed'} label="30일 이전 장기 기록" selected={period === 'archive' && plan.archiveEnabled} onPress={() => gate('30일 이전 장기 기록', () => setPeriod('archive'))} testID="period-archive" /> : null}
      </View>

      <H2>시간대별 분담</H2>
      <View style={styles.grid}>
        {c.bySlot.map((b) => (
          <BucketCard key={b.key} testID={`slot-${b.key}`} title={SLOT_LABEL[b.key]} bucket={b} members={members} badge={b.key === 'night' && nightWeight !== 1 ? `×${nightWeight.toFixed(1)}` : undefined} />
        ))}
      </View>

      <H2>카테고리별 분담</H2>
      <View style={styles.grid}>
        {c.byCategory.map((b) => (
          <BucketCard key={b.key} testID={`cat-${b.key}`} title={`${CATEGORY_EMOJI[b.key]} ${CATEGORY_LABEL[b.key]}`} bucket={b} members={members} />
        ))}
      </View>

      <Card warm>
        <H2>우리가 함께 정한 가중치</H2>
        <Soft>힘든 시간대와 일에 더 마음을 얹기로 약속했어요.</Soft>
        <View style={styles.row}>
          {nonDefault.slice(0, 12).map((x) => <Badge key={x.cat + x.s} tone="coral" label={`${CATEGORY_LABEL[x.cat]} · ${SLOT_LABEL[x.s]} ×${x.w.toFixed(1)}`} />)}
        </View>
        <Pressable onPress={() => router.push('/settings')} style={styles.linkRow}><Text style={styles.link}>가중치 함께 다시 정하기</Text><Ionicons name="chevron-forward" size={16} color={colors.coralDark} /></Pressable>
      </Card>

      <Card>
        <H2>서로에게 보낸 마음</H2>
        <View style={styles.row}>
          {REACTIONS.map((r) => <Badge key={r} tone="sage" label={`${REACTION_EMOJI[r]} ${REACTION_LABEL[r]} ${reactionCounts[r]}`} />)}
        </View>
      </Card>

      {showPaidUi ? <Card>
        <H2>더 깊이 돌아보기</H2>
        <View style={styles.row}>
          <Chip icon={plan.archiveEnabled ? 'trending-up' : 'lock-closed'} label="심층 추세" onPress={() => gate('심층 추세', () => setPanel(panel === 'trend' ? null : 'trend'))} testID="open-trend" />
          <Chip icon={plan.archiveEnabled ? 'document-text' : 'lock-closed'} label="월간 리포트 내보내기" onPress={() => gate('월간 리포트 내보내기', () => setPanel(panel === 'report' ? null : 'report'))} testID="open-report" />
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
      </Card> : null}

      {showPaidUi ? <PaywallModal visible={!!locked} feature={locked ?? ''} onClose={() => setLocked(null)} onUpgrade={DEV_TOOLS_ENABLED ? () => { setLocked(null); router.push('/settings'); } : undefined} /> : null}
    </Screen>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  hero: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border, ...shadow.hero },
  heroCopy: { color: colors.sageDark, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontWeight: '700', color: colors.text, fontSize: 14 },
  linkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  link: { color: colors.coralDark, fontWeight: '700' },
  report: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 4 },
});
